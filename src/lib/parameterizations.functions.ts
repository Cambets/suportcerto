import { createServerFn } from "@tanstack/react-start";
import { setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isSupabaseAdminConfigured } from "@/integrations/supabase/client.server";
import { assertRole } from "@/lib/roles.server";
import { certificadoDownloadName } from "@/lib/certificado";
import * as fs from "node:fs";
import * as path from "node:path";

function getLocalDbPath(): string {
  if (process.env.VERCEL) {
    return path.join("/tmp", ".local_parameterizations.json");
  }
  return path.resolve(process.cwd(), ".local_parameterizations.json");
}

let inMemoryStore: any[] | null = null;

function getLocalStore(): any[] {
  if (inMemoryStore !== null) return inMemoryStore;
  const filePath = getLocalDbPath();
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, "utf-8");
      inMemoryStore = JSON.parse(data) || [];
      return inMemoryStore || [];
    }
  } catch (e) {
    console.error("Local store read error:", e);
  }
  inMemoryStore = [];
  return inMemoryStore;
}

function saveLocalStore(items: any[]) {
  inMemoryStore = items;
  const filePath = getLocalDbPath();
  try {
    fs.writeFileSync(filePath, JSON.stringify(items, null, 2), "utf-8");
  } catch (e) {
    console.error("Local store write error:", e);
  }
}

// Quadro e certificados: só admin ou suporte. Sem papel = 403 (não há mais liberação automática
// nem "primeiro usuário vira admin").
async function assertAdmin(userId: string) {
  await assertRole(userId, ["admin", "suporte"]);
}

export const listParameterizations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const userId = context.userId;
    await assertAdmin(userId);
    if (isSupabaseAdminConfigured()) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("system_parameterizations")
          .select(
            "id, client_name, form_type, form_types, status, step_current, public_token, created_at, updated_at, completed_at, token_expires_at, form_data",
          )
          .order("updated_at", { ascending: false });
        if (!error && data) return await attachFollowups(supabaseAdmin as unknown as UntypedClient, data);
      } catch {
        // fallback local
      }
    }
    return getLocalStore();
  });

const ALL_TYPES = ["nfe", "nfce", "mdfe", "cte", "nfse"] as const;
const STATUSES = ["pendente", "em_andamento", "concluido"] as const;

function primaryFromTypes(types: readonly (typeof ALL_TYPES)[number][]) {
  const arr = Array.isArray(types) ? types : [];
  return arr.includes("mdfe") && !arr.includes("nfe") ? "mdfe" : (arr[0] ?? "nfe");
}

function toValidUuidOrNull(val?: string | null): string | null {
  if (!val) return null;
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val);
  return isUuid ? val : null;
}

function genToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const TOKEN_TTL_DAYS = 30;

function tokenExpiryFromNow() {
  return new Date(Date.now() + TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

/** Telefone do contador (DDD + número, com ou sem 55), guardado no formato "(11) 90000-0000". */
const contadorTelefone = z
  .string()
  .transform((v) => {
    let d = v.replace(/\D/g, "");
    if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
    return d;
  })
  .refine((d) => d.length === 10 || d.length === 11, "Informe o WhatsApp com DDD (10 ou 11 dígitos).")
  .transform((d) => (d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`));

/** Prazo de entrega padrão e máximo de um processo novo, em dias corridos a partir da criação. */
const PRAZO_MAX_DIAS = 5;

/**
 * Prazo do card na criação: o dia pedido pelo navegador (fuso local da equipe) ou hoje + 5.
 * Recusa data no passado ou além de 5 dias (1 dia de folga para a diferença de fuso do servidor).
 */
function prazoDeEntrega(pedido?: string): string {
  const dia = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  if (!pedido) return dia(PRAZO_MAX_DIAS);
  if (pedido < dia(-1) || pedido > dia(PRAZO_MAX_DIAS + 1)) {
    setResponseStatus(400);
    throw new Error(`O prazo de entrega deve ser de no máximo ${PRAZO_MAX_DIAS} dias a partir de hoje.`);
  }
  return pedido;
}

export const createParameterization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      client_name: z.string().min(1).max(200),
      form_types: z.array(z.enum(ALL_TYPES)).min(1),
      include_boleto: z.boolean().optional(),
      contador_nome: z.string().trim().max(120).optional(),
      contador_telefone: contadorTelefone.optional(),
      /** Prazo de entrega (dia local do navegador, "AAAA-MM-DD"): no máximo PRAZO_MAX_DIAS após hoje. */
      due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const userId = context.userId;
    await assertAdmin(userId);
    const primary = primaryFromTypes(data.form_types);
    const dueDate = prazoDeEntrega(data.due_date);
    // Contato do contador informado pela equipe: vai para o cadastro (o contador vê já preenchido)
    // e a cobrança pelo WhatsApp abre direto na conversa dele.
    const contato = {
      ...(data.contador_nome ? { contador_nome: data.contador_nome } : {}),
      ...(data.contador_telefone ? { contador_telefone: data.contador_telefone } : {}),
    };
    const token = genToken();
    const modules_selected: string[] = [...data.form_types];
    if (data.include_boleto && !modules_selected.includes("boleto")) {
      modules_selected.push("boleto");
    }

    const newRecord = {
      id: crypto.randomUUID(),
      client_name: data.client_name,
      form_type: primary,
      form_types: data.form_types,
      form_data: { modules_selected, ...(Object.keys(contato).length ? { empresa_global: contato } : {}) },
      status: "pendente",
      step_current: 0,
      public_token: token,
      token_expires_at: tokenExpiryFromNow(),
      created_by: toValidUuidOrNull(userId),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (isSupabaseAdminConfigured()) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: row, error } = await supabaseAdmin
          .from("system_parameterizations")
          .insert(newRecord as any)
          .select("id, public_token, client_name, form_type, form_types")
          .single();
        if (error) {
          console.error("[createParameterization] Supabase insert error:", error);
        } else if (row) {
          // Prazo já nasce com o card. Se a gravação falhar, o processo continua criado (sem prazo).
          const { error: schedErr } = await (supabaseAdmin as unknown as UntypedClient)
            .from("parameterization_schedule")
            .upsert({ parameterization_id: row.id, due_date: dueDate, updated_by: toValidUuidOrNull(userId) });
          if (schedErr) console.error("[createParameterization] prazo não gravado:", schedErr.code, schedErr.message);
          return { ...row, due_date: schedErr ? null : dueDate };
        }
      } catch (e) {
        console.error("[createParameterization] Supabase exception:", e);
      }
    }

    const localStore = getLocalStore();
    localStore.unshift({ ...newRecord, due_date: dueDate });
    saveLocalStore(localStore);
    return newRecord;
  });

export const updateParameterization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      id: z.string().uuid(),
      client_name: z.string().min(1).max(200).optional(),
      form_types: z.array(z.enum(ALL_TYPES)).min(1).optional(),
      status: z.enum(STATUSES).optional(),
      form_data: z.record(z.string(), z.any()).optional(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const userId = context.userId;
    await assertAdmin(userId);
    const patch: any = { updated_at: new Date().toISOString() };
    if (data.client_name !== undefined) patch.client_name = data.client_name;
    if (data.status !== undefined) patch.status = data.status;
    if (data.form_data !== undefined) patch.form_data = data.form_data;
    if (data.form_types !== undefined) {
      patch.form_types = data.form_types;
      patch.form_type = primaryFromTypes(data.form_types);
    }

    if (isSupabaseAdminConfigured()) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin
          .from("system_parameterizations")
          .update(patch)
          .eq("id", data.id);
        if (!error) return { ok: true };
      } catch {}
    }

    const localStore = getLocalStore();
    const idx = localStore.findIndex((r) => r.id === data.id);
    if (idx !== -1) {
      localStore[idx] = { ...localStore[idx], ...patch };
      saveLocalStore(localStore);
    }
    return { ok: true };
  });

export const regenerateParameterizationToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), reopen: z.boolean().optional() }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const userId = context.userId;
    await assertAdmin(userId);
    const token = genToken();
    const patch: Record<string, unknown> = {
      public_token: token,
      token_expires_at: tokenExpiryFromNow(),
      updated_at: new Date().toISOString(),
    };
    if (data.reopen) {
      patch.completed_at = null;
      patch.status = "em_andamento";
    }

    if (isSupabaseAdminConfigured()) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: row, error } = await supabaseAdmin
          .from("system_parameterizations")
          .update(patch as any)
          .eq("id", data.id)
          .select("id, public_token")
          .single();
        if (!error && row) return row;
      } catch {}
    }

    const localStore = getLocalStore();
    const idx = localStore.findIndex((r) => r.id === data.id);
    if (idx !== -1) {
      localStore[idx] = { ...localStore[idx], ...patch };
      saveLocalStore(localStore);
      return { id: data.id, public_token: token };
    }
    return { id: data.id, public_token: token };
  });

export const duplicateParameterization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const userId = context.userId;
    await assertAdmin(userId);
    const localStore = getLocalStore();
    let src = localStore.find((r) => r.id === data.id);

    if (!src && isSupabaseAdminConfigured()) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: dbSrc } = await supabaseAdmin
          .from("system_parameterizations")
          .select("*")
          .eq("id", data.id)
          .maybeSingle();
        if (dbSrc) src = dbSrc;
      } catch {}
    }

    const newRecord = {
      id: crypto.randomUUID(),
      client_name: src ? `${src.client_name} (cópia)` : "Novo Cliente (cópia)",
      form_type: src?.form_type || "nfe",
      form_types: src?.form_types || ["nfe"],
      form_data: src?.form_data || {},
      status: "pendente",
      step_current: 0,
      public_token: genToken(),
      token_expires_at: tokenExpiryFromNow(),
      created_by: toValidUuidOrNull(userId),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (isSupabaseAdminConfigured()) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: row, error } = await supabaseAdmin
          .from("system_parameterizations")
          .insert(newRecord as any)
          .select("id, public_token, client_name")
          .single();
        if (!error && row) return row;
      } catch {}
    }

    localStore.unshift(newRecord);
    saveLocalStore(localStore);
    return newRecord;
  });

export const deleteParameterization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const userId = context.userId;
    await assertAdmin(userId);
    if (isSupabaseAdminConfigured()) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("system_parameterizations").delete().eq("id", data.id);
      } catch {}
    }

    const localStore = getLocalStore();
    saveLocalStore(localStore.filter((r) => r.id !== data.id));
    return { ok: true };
  });

// ===== PÚBLICO: link do contador (/p/<token>) =====
// Sem login: o token é a única credencial. Por isso o servidor valida o token ANTES de devolver ou
// gravar qualquer dado. Link inexistente, vencido ou de formulário concluído não devolve nada.

const TOKEN_COLUMNS = "id, status, completed_at, token_expires_at, created_at";

type TokenRow = {
  id: string;
  status?: string | null;
  completed_at?: string | null;
  token_expires_at?: string | null;
  created_at?: string | null;
};

/** Motivo para recusar o token, ou null se ele está válido. Na dúvida, recusa. */
type TokenRejection = { status: number; message: string };

function tokenRejection(row: TokenRow | null | undefined): TokenRejection | null {
  if (!row) return { status: 404, message: "Link inválido ou não encontrado." };
  if (row.completed_at || row.status === "concluido") {
    return {
      status: 410,
      message:
        "Este formulário já foi finalizado e enviado. Solicite um novo link ao time Certifica se precisar alterar algo.",
    };
  }
  // Sem data de validade gravada (registros antigos): vale o prazo padrão a partir da criação.
  const expiresAt = row.token_expires_at
    ? Date.parse(row.token_expires_at)
    : row.created_at
      ? Date.parse(row.created_at) + TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
      : Number.NaN;
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) {
    return { status: 410, message: "Link expirado. Solicite um novo link ao time Certifica." };
  }
  return null;
}

/** Busca o registro pelo token e recusa (com status HTTP) se não puder ser usado. */
async function requireUsableToken(token: string): Promise<TokenRow> {
  let row: TokenRow | null = null;
  if (isSupabaseAdminConfigured()) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("system_parameterizations")
      .select(TOKEN_COLUMNS)
      .eq("public_token", token)
      .maybeSingle();
    if (error) {
      setResponseStatus(503);
      throw new Error("Não foi possível validar o link agora. Tente novamente em instantes.");
    }
    row = (data as TokenRow | null) ?? null;
  } else {
    row = getLocalStore().find((r) => r.public_token === token) ?? null;
  }
  const rejection = tokenRejection(row);
  if (rejection) {
    setResponseStatus(rejection.status);
    throw new Error(rejection.message);
  }
  return row as TokenRow;
}

export const getParameterizationByToken = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token: z.string().min(10).max(64) }).parse(d))
  .handler(async ({ data }) => {
    const valid = await requireUsableToken(data.token);
    if (isSupabaseAdminConfigured()) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: row, error } = await supabaseAdmin
        .from("system_parameterizations")
        .select(
          "id, client_name, form_type, form_types, status, step_current, form_data, updated_at, token_expires_at, completed_at",
        )
        .eq("id", valid.id)
        .maybeSingle();
      if (error || !row) {
        setResponseStatus(503);
        throw new Error(
          "Não foi possível carregar o formulário agora. Tente novamente em instantes.",
        );
      }
      return { ...row, locked: false };
    }
    const row = getLocalStore().find((r) => r.id === valid.id);
    return { ...row, locked: false };
  });

export const updateParameterizationByToken = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        token: z.string().min(10).max(64),
        step_current: z.number().int().min(0).max(50).optional(),
        form_data: z.record(z.string(), z.any()).optional(),
        status: z.enum(["pendente", "em_andamento", "concluido"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    // Link vencido, inexistente ou de formulário concluído não grava nada.
    const valid = await requireUsableToken(data.token);
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (data.step_current !== undefined) patch.step_current = data.step_current;
    if (data.form_data !== undefined) patch.form_data = data.form_data as any;
    if (data.status !== undefined) {
      patch.status = data.status;
      if (data.status === "concluido") patch.completed_at = new Date().toISOString();
    }

    if (isSupabaseAdminConfigured()) {
      // Antes o erro do banco era ignorado e a função sempre devolvia ok: o contador via
      // "concluído" mesmo quando nada tinha sido gravado. Agora a falha chega à tela.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin
        .from("system_parameterizations")
        .update(patch as any)
        .eq("id", valid.id);
      if (error) {
        console.error("[contador] falha ao gravar formulário:", error.code, error.message);
        setResponseStatus(503);
        throw new Error(
          "Não conseguimos salvar agora. Seus dados continuam nesta tela: aguarde um instante e tente de novo.",
        );
      }
      return { ok: true };
    }

    const localStore = getLocalStore();
    const idx = localStore.findIndex((r) => r.id === valid.id);
    if (idx !== -1) {
      localStore[idx] = { ...localStore[idx], ...patch };
      saveLocalStore(localStore);
    }
    return { ok: true };
  });

// ===== Certificado digital (.pfx/.p12) =====
const CERT_BUCKET = "certificados";

export const uploadCertificateByToken = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        token: z.string().min(10).max(64),
        file_name: z.string().min(1).max(200),
        content_base64: z.string(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    // Mesma validação do link: inexistente, vencido ou concluído não recebe arquivo.
    const currentRecord = await requireUsableToken(data.token);

    if (!/\.(pfx|p12)$/i.test(data.file_name)) {
      throw new Error("Formato inválido. Selecione apenas arquivos .pfx ou .p12.");
    }
    let binary: Uint8Array;
    try {
      binary = Uint8Array.from(atob(data.content_base64), (c) => c.charCodeAt(0));
    } catch {
      throw new Error(
        "O arquivo está vazio ou corrompido — selecione um certificado .pfx/.p12 válido",
      );
    }
    if (binary.byteLength < 64 || binary[0] !== 0x30) {
      throw new Error(
        "O arquivo está vazio ou corrompido — selecione um certificado .pfx/.p12 válido",
      );
    }
    if (binary.byteLength > 10 * 1024 * 1024) throw new Error("Arquivo maior que 10 MB");
    const safeName = data.file_name.replace(/[^\w.-]+/g, "_");
    const certPath = `${currentRecord.id}/${Date.now()}_${safeName}`;

    if (isSupabaseAdminConfigured()) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        try {
          const { data: buckets } = await supabaseAdmin.storage.listBuckets();
          const exists = buckets?.some((b) => b.name === CERT_BUCKET);
          if (!exists) {
            await supabaseAdmin.storage.createBucket(CERT_BUCKET, {
              public: false,
              fileSizeLimit: 10 * 1024 * 1024,
            });
          }
        } catch {}

        const { error: upErr } = await supabaseAdmin.storage
          .from(CERT_BUCKET)
          .upload(certPath, binary, { contentType: "application/x-pkcs12", upsert: true });

        if (!upErr) {
          return { path: certPath, name: data.file_name, size: binary.byteLength };
        }
        console.error("[certificado] upload recusado pelo Storage:", upErr.message);
      } catch (e) {
        console.error("[certificado] falha no upload:", e instanceof Error ? e.message : e);
      }
      // Com Supabase configurado (produção) não cai mais no disco local: na Vercel ele é /tmp,
      // apagado entre execuções, e a tela dizia "enviado com segurança" para um arquivo perdido.
      setResponseStatus(503);
      throw new Error("Não conseguimos enviar o certificado agora. Tente de novo em alguns instantes.");
    }

    // Fallback local (só sem Supabase configurado, no desenvolvimento)
    try {
      const uploadsDir = process.env.VERCEL
        ? path.join("/tmp", ".local_uploads", "certificados", currentRecord.id)
        : path.resolve(process.cwd(), ".local_uploads", "certificados", currentRecord.id);
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }
      const localFilePath = path.join(uploadsDir, `${Date.now()}_${safeName}`);
      fs.writeFileSync(localFilePath, binary);
      return { path: `local://${certPath}`, name: data.file_name, size: binary.byteLength };
    } catch (localErr: any) {
      throw new Error(`Falha ao salvar o certificado: ${localErr?.message || "erro de armazenamento"}`);
    }
  });

export const getCertificateDownloadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ path: z.string().min(3).max(400) }).parse(d))
  .handler(async ({ context, data }) => {
    const userId = context.userId;
    await assertAdmin(userId);
    if (isSupabaseAdminConfigured()) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const cleanPath = data.path.replace(/^local:\/\//, "");
        const { data: signed, error } = await supabaseAdmin.storage
          .from(CERT_BUCKET)
          .createSignedUrl(cleanPath, 300, { download: certificadoDownloadName(cleanPath) });
        if (!error && signed) {
          return { url: signed.signedUrl };
        }
      } catch {}
    }
    return { url: "#" };
  });

// ---------------------------------------------------------------------------------------------
// Acompanhamento do quadro: lembretes compartilhados e checklist de implantação.
// Ficam em tabelas próprias (migração 20261217230000) para não mexer no updated_at do processo.
// Se as tabelas ainda não existirem, o quadro continua funcionando sem esses dados.

type Followup = {
  last_reminder_at: string | null;
  reminder_count: number;
  implantation_checklist: Record<string, boolean>;
  implanted_at: string | null;
  due_date: string | null;
  next_contact_on: string | null;
  next_contact_note: string | null;
  training_at: string | null;
  training_by: string | null;
};

// As tabelas novas ainda não estão nos tipos gerados do Supabase (types.ts): cliente sem tipagem só aqui.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UntypedClient = { from: (table: string) => any };
type BoardRow = { id: string } & Record<string, unknown>;

async function attachFollowups(sb: UntypedClient, rows: BoardRow[]): Promise<BoardRow[]> {
  const extra = new Map<string, Followup>();
  const get = (id: string) => {
    let f = extra.get(id);
    if (!f) {
      f = {
        last_reminder_at: null,
        reminder_count: 0,
        implantation_checklist: {},
        implanted_at: null,
        due_date: null,
        next_contact_on: null,
        next_contact_note: null,
        training_at: null,
        training_by: null,
      };
      extra.set(id, f);
    }
    return f;
  };
  try {
    const since = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await sb
      .from("parameterization_reminders")
      .select("parameterization_id, sent_at")
      .gte("sent_at", since)
      .order("sent_at", { ascending: false })
      .limit(5000);
    if (!error && data) {
      for (const r of data) {
        const f = get(r.parameterization_id);
        if (!f.last_reminder_at) f.last_reminder_at = r.sent_at;
        f.reminder_count++;
      }
    }
  } catch {
    // tabela ainda não criada: o quadro segue sem esses dados
  }
  try {
    const { data, error } = await sb
      .from("parameterization_implantations")
      .select("parameterization_id, checklist, implanted_at");
    if (!error && data) {
      for (const r of data) {
        const f = get(r.parameterization_id);
        f.implantation_checklist = r.checklist ?? {};
        f.implanted_at = r.implanted_at ?? null;
      }
    }
  } catch {
    // tabela ainda não criada: o quadro segue sem esses dados
  }
  try {
    const { data, error } = await sb
      .from("parameterization_schedule")
      // "*": continua lendo as datas mesmo se a coluna training_by (20261218200000) ainda não existir.
      .select("*");
    if (!error && data) {
      for (const r of data) {
        const f = get(r.parameterization_id);
        f.due_date = r.due_date ?? null;
        f.next_contact_on = r.next_contact_on ?? null;
        f.next_contact_note = r.next_contact_note ?? null;
        f.training_at = r.training_at ?? null;
        f.training_by = r.training_by ?? null;
      }
    }
  } catch {
    // tabela ainda não criada (migração 20261218150000): o quadro segue sem as datas
  }
  return rows.map((row) => ({ ...row, ...(extra.get(row.id) ?? {}) }));
}

export const recordParameterizationReminder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const sentAt = new Date().toISOString();
    if (isSupabaseAdminConfigured()) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await (supabaseAdmin as unknown as UntypedClient)
          .from("parameterization_reminders")
          .insert({ parameterization_id: data.id, sent_by: toValidUuidOrNull(context.userId), sent_at: sentAt });
        // shared: false = tabela ainda não criada; o navegador guarda o lembrete localmente.
        return { shared: !error, sent_at: sentAt };
      } catch {
        return { shared: false, sent_at: sentAt };
      }
    }
    const store = getLocalStore();
    const row = store.find((r) => r.id === data.id);
    if (row) {
      row.last_reminder_at = sentAt;
      row.reminder_count = (row.reminder_count ?? 0) + 1;
      saveLocalStore(store);
    }
    return { shared: true, sent_at: sentAt };
  });

export const IMPLANTATION_ITEMS = ["certificado", "numeracao", "regras", "cliente"] as const;

export const saveParameterizationImplantation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        checklist: z.object(Object.fromEntries(IMPLANTATION_ITEMS.map((k) => [k, z.boolean()])) as Record<(typeof IMPLANTATION_ITEMS)[number], z.ZodBoolean>),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const done = IMPLANTATION_ITEMS.every((k) => data.checklist[k]);
    const now = new Date().toISOString();
    const implantedAt = done ? now : null;
    if (isSupabaseAdminConfigured()) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await (supabaseAdmin as unknown as UntypedClient).from("parameterization_implantations").upsert({
        parameterization_id: data.id,
        checklist: data.checklist,
        implanted_at: implantedAt,
        updated_by: toValidUuidOrNull(context.userId),
        updated_at: now,
      });
      if (error) {
        console.error("[implantacao] falha ao salvar checklist:", error.code, error.message);
        setResponseStatus(503);
        // 42P01 = tabela não existe; PGRST205 = PostgREST não conhece a tabela (migração não aplicada
        // ou cache de schema desatualizado). Qualquer outro código é outro problema: mostra o código.
        if (error.code === "42P01" || error.code === "PGRST205") {
          throw new Error(
            "Checklist de implantação indisponível: a tabela parameterization_implantations não existe no Supabase. Aplique a migração 20261217230000 no SQL Editor.",
          );
        }
        throw new Error(`Não foi possível salvar o checklist (código ${error.code ?? "desconhecido"}: ${error.message ?? "sem detalhe"}).`);
      }
      return { implanted_at: implantedAt };
    }
    const store = getLocalStore();
    const row = store.find((r) => r.id === data.id);
    if (row) {
      row.implantation_checklist = data.checklist;
      row.implanted_at = implantedAt;
      saveLocalStore(store);
    }
    return { implanted_at: implantedAt };
  });

// Agenda do quadro (migração 20261218150000): prazo de entrega, próximo contato e treinamento.
const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
  .nullable();

export const saveParameterizationSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        due_date: isoDay,
        next_contact_on: isoDay,
        next_contact_note: z.string().trim().max(280).nullable(),
        training_at: z.string().datetime({ offset: true }).nullable(),
        training_by: z.string().trim().max(80).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const values = {
      due_date: data.due_date,
      next_contact_on: data.next_contact_on,
      next_contact_note: data.next_contact_note || null,
      training_at: data.training_at,
      training_by: data.training_by || null,
    };
    if (isSupabaseAdminConfigured()) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await (supabaseAdmin as unknown as UntypedClient).from("parameterization_schedule").upsert({
        parameterization_id: data.id,
        ...values,
        updated_by: toValidUuidOrNull(context.userId),
        updated_at: new Date().toISOString(),
      });
      if (error) {
        console.error("[agenda] falha ao salvar datas:", error.code, error.message);
        setResponseStatus(503);
        if (error.code === "42P01" || error.code === "PGRST205") {
          throw new Error(
            "Datas indisponíveis: a tabela parameterization_schedule não existe no Supabase. Aplique a migração 20261218150000 no SQL Editor.",
          );
        }
        throw new Error(`Não foi possível salvar as datas (código ${error.code ?? "desconhecido"}).`);
      }
      return values;
    }
    const store = getLocalStore();
    const row = store.find((r) => r.id === data.id);
    if (row) {
      Object.assign(row, values);
      saveLocalStore(store);
    }
    return values;
  });

/**
 * Grava nome/WhatsApp do contador em form_data.empresa_global sem tocar no resto do formulário.
 * Lê e regrava o form_data no servidor (merge), para não sobrescrever o que o contador já preencheu.
 */
export const setContadorContato = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        contador_telefone: contadorTelefone,
        contador_nome: z.string().trim().max(120).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const merge = (fd: Record<string, unknown> | null | undefined) => {
      const base = fd && typeof fd === "object" ? fd : {};
      const emp = (base.empresa_global && typeof base.empresa_global === "object" ? base.empresa_global : {}) as Record<string, unknown>;
      return {
        ...base,
        empresa_global: {
          ...emp,
          contador_telefone: data.contador_telefone,
          ...(data.contador_nome && !emp.contador_nome ? { contador_nome: data.contador_nome } : {}),
        },
      };
    };
    if (isSupabaseAdminConfigured()) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const sb = supabaseAdmin as unknown as UntypedClient;
      const { data: row, error } = await sb.from("system_parameterizations").select("form_data").eq("id", data.id).maybeSingle();
      if (error || !row) {
        setResponseStatus(error ? 503 : 404);
        throw new Error(error ? "Não foi possível ler o processo agora." : "Processo não encontrado.");
      }
      const { error: upErr } = await sb.from("system_parameterizations").update({ form_data: merge(row.form_data) }).eq("id", data.id);
      if (upErr) {
        console.error("[contato-contador] falha ao salvar:", upErr.code, upErr.message);
        setResponseStatus(503);
        throw new Error("Não foi possível salvar o WhatsApp do contador agora.");
      }
      return { contador_telefone: data.contador_telefone };
    }
    const store = getLocalStore();
    const row = store.find((r) => r.id === data.id);
    if (row) {
      row.form_data = merge(row.form_data);
      saveLocalStore(store);
    }
    return { contador_telefone: data.contador_telefone };
  });
