-- Quem da equipe vai dar o treinamento (várias pessoas treinam): texto livre no card.
ALTER TABLE public.parameterization_schedule
  ADD COLUMN IF NOT EXISTS training_by text
  CHECK (training_by IS NULL OR char_length(training_by) <= 80);

NOTIFY pgrst, 'reload schema';
