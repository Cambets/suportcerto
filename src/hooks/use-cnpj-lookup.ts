import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

export type BrasilApiCnpj = {
  razao_social?: string;
  nome_fantasia?: string;
  cnae_fiscal?: number | string;
  cnae_fiscal_descricao?: string;
  cep?: string;
  municipio?: string;
  uf?: string;
  logradouro?: string;
  numero?: string;
  bairro?: string;
};

export function useCnpjLookup(
  onResult: (data: BrasilApiCnpj) => void,
  onLookupError?: (message: string) => void,
) {
  const [loading, setLoading] = useState(false);
  const lastRef = useRef<string>("");

  const lookup = useCallback(
    async (raw: string, force = false) => {
      const digits = (raw ?? "").replace(/\D/g, "");
      if (!isValidCnpj(digits)) {
        const msg = "CNPJ inválido — confira os dígitos";
        onLookupError?.(msg);
        toast.error(msg);
        return;
      }
      if (!force && digits === lastRef.current) return;
      lastRef.current = digits;
      setLoading(true);
      try {
        const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digits}`);
        if (!r.ok) throw new Error("not found");
        const data = (await r.json()) as BrasilApiCnpj;
        onResult(data);
        onLookupError?.("");
        toast.success("Dados da empresa carregados pela Receita Federal.");
      } catch {
        // Fallback para ReceitaWS se a BrasilAPI falhar
        try {
          const r2 = await fetch(`https://corsproxy.io/?https://receitaws.com.br/v1/cnpj/${digits}`);
          if (r2.ok) {
            const data2 = await r2.json();
            if (data2.status === "OK") {
              onResult({
                razao_social: data2.nome,
                nome_fantasia: data2.fantasia,
                cnae_fiscal: data2.atividade_principal?.[0]?.code,
                cnae_fiscal_descricao: data2.atividade_principal?.[0]?.text,
                cep: data2.cep,
                municipio: data2.municipio,
                uf: data2.uf,
                logradouro: data2.logradouro,
                numero: data2.numero,
                bairro: data2.bairro,
              });
              onLookupError?.("");
              toast.success("Dados da empresa carregados pela Receita Federal.");
              return;
            }
          }
        } catch { /* noop */ }

        const msg = "Não foi possível consultar agora, tente novamente";
        onLookupError?.(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [onResult, onLookupError],
  );

  return { loading, lookup };
}

export function isValidCnpj(v: string): boolean {
  const d = (v || "").replace(/\D/g, "");
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const calc = (base: string, weights: number[]) => {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) {
      sum += parseInt(base[i], 10) * weights[i];
    }
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return (
    calc(d.slice(0, 12), w1) === parseInt(d[12], 10) &&
    calc(d.slice(0, 13), w2) === parseInt(d[13], 10)
  );
}

export function formatCnaeFromApi(v: number | string | undefined): string {
  if (v === undefined || v === null) return "";
  const d = String(v).replace(/\D/g, "").padStart(7, "0").slice(-7);
  if (d.length !== 7) return "";
  return `${d.slice(0, 4)}-${d.slice(4, 5)}/${d.slice(5, 7)}`;
}
