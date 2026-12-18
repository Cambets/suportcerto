-- Quadro de parametrização: lembretes compartilhados, checklist de implantação e vídeos tutoriais.
-- Tabelas próprias (e não colunas em system_parameterizations) porque o gatilho de updated_at daquela
-- tabela zeraria o contador "Parado há" a cada lembrete ou item marcado.
-- Acesso só pelo servidor (service role) depois de assertRole(admin/suporte): RLS ligado e nenhuma
-- política para anon/authenticated = negado por padrão.

-- 1. Lembretes enviados ao contador (um registro por envio).
CREATE TABLE IF NOT EXISTS public.parameterization_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parameterization_id uuid NOT NULL REFERENCES public.system_parameterizations(id) ON DELETE CASCADE,
  channel text NOT NULL DEFAULT 'whatsapp' CHECK (channel IN ('whatsapp')),
  sent_by uuid,
  sent_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS parameterization_reminders_param_sent_idx
  ON public.parameterization_reminders (parameterization_id, sent_at DESC);
ALTER TABLE public.parameterization_reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.parameterization_reminders FROM anon, authenticated;
GRANT ALL ON public.parameterization_reminders TO service_role;

-- 2. Checklist de implantação (um por processo concluído).
CREATE TABLE IF NOT EXISTS public.parameterization_implantations (
  parameterization_id uuid PRIMARY KEY REFERENCES public.system_parameterizations(id) ON DELETE CASCADE,
  checklist jsonb NOT NULL DEFAULT '{}'::jsonb,
  implanted_at timestamptz,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.parameterization_implantations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.parameterization_implantations FROM anon, authenticated;
GRANT ALL ON public.parameterization_implantations TO service_role;

-- 3. Bucket público só com os vídeos tutoriais do formulário do contador (sem dado de cliente).
--    Os arquivos são enviados pelo painel do Supabase: tutorial-nfe.mp4, tutorial-nfe-nfce.mp4,
--    tutorial-completo.mp4. Leitura pública pela URL; escrita só pelo painel/service role.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('tutoriais', 'tutoriais', true, 104857600, ARRAY['video/mp4'])
ON CONFLICT (id) DO NOTHING;
