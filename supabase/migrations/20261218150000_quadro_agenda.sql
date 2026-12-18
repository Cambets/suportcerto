-- Agenda do quadro de parametrização: prazo de entrega, próximo contato e data do treinamento.
-- Tabela própria (como parameterization_implantations) para não mexer no updated_at do processo,
-- que é o que o contador "Parado há X dias" usa.
-- Acesso só pelo servidor (service_role): anon e authenticated não leem nem escrevem.

CREATE TABLE IF NOT EXISTS public.parameterization_schedule (
  parameterization_id uuid PRIMARY KEY REFERENCES public.system_parameterizations(id) ON DELETE CASCADE,
  due_date date,
  next_contact_on date,
  next_contact_note text CHECK (next_contact_note IS NULL OR char_length(next_contact_note) <= 280),
  training_at timestamptz,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.parameterization_schedule ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.parameterization_schedule FROM anon, authenticated;
GRANT ALL ON public.parameterization_schedule TO service_role;

NOTIFY pgrst, 'reload schema';
