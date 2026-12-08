import type { ComboboxOption } from "@/components/ui/combobox";

export type CnaeOption = ComboboxOption & {
  description: string;
};

export const CNAE_OPTIONS: CnaeOption[] = [
  {
    value: "4711-3/01",
    label: "4711-3/01 — Hipermercados (comércio varejista)",
    description:
      "Comércio varejista de mercadorias em geral, com predominância de produtos alimentícios - hipermercados",
  },
  {
    value: "4711-3/02",
    label: "4711-3/02 — Supermercados (comércio varejista)",
    description:
      "Comércio varejista de mercadorias em geral, com predominância de produtos alimentícios - supermercados",
  },
  {
    value: "4712-1/00",
    label: "4712-1/00 — Minimercados, mercearias e armazéns",
    description:
      "Comércio varejista de mercadorias em geral, com predominância de produtos alimentícios - minimercados, mercearias e armazéns",
  },
  {
    value: "4721-1/02",
    label: "4721-1/02 — Padaria e confeitaria com predominância de revenda",
    description: "Padaria e confeitaria com predominância de revenda",
  },
  {
    value: "4722-9/01",
    label: "4722-9/01 — Açougues (comércio varejista de carnes)",
    description: "Comércio varejista de carnes - açougues",
  },
  {
    value: "4723-7/00",
    label: "4723-7/00 — Comércio varejista de bebidas",
    description: "Comércio varejista de bebidas",
  },
  {
    value: "4731-8/00",
    label: "4731-8/00 — Posto de combustíveis (comércio varejista)",
    description: "Comércio varejista de combustíveis para veículos automotores",
  },
  {
    value: "4744-0/01",
    label: "4744-0/01 — Comércio varejista de ferragens e ferramentas",
    description: "Comércio varejista de ferragens e ferramentas",
  },
  {
    value: "4744-0/99",
    label: "4744-0/99 — Materiais de construção em geral",
    description: "Comércio varejista de materiais de construção em geral",
  },
  {
    value: "4751-2/01",
    label: "4751-2/01 — Equipamentos e suprimentos de informática",
    description: "Comércio varejista especializado de equipamentos e suprimentos de informática",
  },
  {
    value: "4753-9/00",
    label: "4753-9/00 — Eletrodomésticos e equipamentos de áudio e vídeo",
    description:
      "Comércio varejista especializado de eletrodomésticos e equipamentos de áudio e vídeo",
  },
  {
    value: "4754-7/01",
    label: "4754-7/01 — Comércio varejista de móveis",
    description: "Comércio varejista de móveis",
  },
  {
    value: "4761-0/03",
    label: "4761-0/03 — Papelaria (comércio varejista de artigos)",
    description: "Comércio varejista de artigos de papelaria",
  },
  {
    value: "4771-7/01",
    label: "4771-7/01 — Farmácias e drogarias (produtos farmacêuticos)",
    description: "Comércio varejista de produtos farmacêuticos, sem manipulação de fórmulas",
  },
  {
    value: "4772-5/00",
    label: "4772-5/00 — Cosméticos, perfumaria e higiene pessoal",
    description: "Comércio varejista de cosméticos, produtos de perfumaria e de higiene pessoal",
  },
  {
    value: "4781-4/00",
    label: "4781-4/00 — Vestuário e acessórios (roupas)",
    description: "Comércio varejista de artigos do vestuário e acessórios",
  },
  {
    value: "4782-2/01",
    label: "4782-2/01 — Comércio varejista de calçados",
    description: "Comércio varejista de calçados",
  },
  {
    value: "4789-0/99",
    label: "4789-0/99 — Outros produtos varejistas não especificados",
    description: "Comércio varejista de outros produtos não especificados anteriormente",
  },
  {
    value: "4530-7/03",
    label: "4530-7/03 — Peças e acessórios novos para veículos automotores",
    description: "Comércio a varejo de peças e acessórios novos para veículos automotores",
  },
  {
    value: "4520-0/01",
    label: "4520-0/01 — Oficina mecânica (manutenção e reparação de veículos)",
    description: "Serviços de manutenção e reparação mecânica de veículos automotores",
  },
  {
    value: "4639-7/01",
    label: "4639-7/01 — Comércio atacadista de produtos alimentícios em geral",
    description: "Comércio atacadista de produtos alimentícios em geral",
  },
  {
    value: "4644-3/01",
    label: "4644-3/01 — Comércio atacadista de medicamentos e drogas",
    description: "Comércio atacadista de medicamentos e drogas de uso humano",
  },
  {
    value: "4649-4/99",
    label: "4649-4/99 — Comércio atacadista de outros equipamentos e artigos",
    description: "Comércio atacadista de outros equipamentos e artigos de uso pessoal e doméstico",
  },
  {
    value: "4930-2/01",
    label: "4930-2/01 — Transporte rodoviário de carga municipal",
    description: "Transporte rodoviário de carga, exceto produtos perigosos e mudanças, municipal",
  },
  {
    value: "4930-2/02",
    label: "4930-2/02 — Transporte rodoviário de carga intermunicipal/interestadual",
    description:
      "Transporte rodoviário de carga, exceto produtos perigosos e mudanças, intermunicipal, interestadual e internacional",
  },
  {
    value: "5611-2/01",
    label: "5611-2/01 — Restaurantes e similares",
    description: "Restaurantes e similares",
  },
  {
    value: "5611-2/03",
    label: "5611-2/03 — Lanchonetes, casas de chá, sucos e similares",
    description: "Lanchonetes, casas de chá, de sucos e similares",
  },
  {
    value: "5620-1/04",
    label: "5620-1/04 — Fornecimento de alimentos preparados (delivery/marmitas)",
    description: "Fornecimento de alimentos preparados preponderantemente para consumo domiciliar",
  },
  {
    value: "4120-4/00",
    label: "4120-4/00 — Construção de edifícios",
    description: "Construção de edifícios",
  },
  {
    value: "4321-5/00",
    label: "4321-5/00 — Instalação e manutenção elétrica",
    description: "Instalação e manutenção elétrica",
  },
  {
    value: "6201-5/01",
    label: "6201-5/01 — Desenvolvimento de programas de computador sob encomenda",
    description: "Desenvolvimento de programas de computador sob encomenda",
  },
  {
    value: "6202-3/00",
    label: "6202-3/00 — Desenvolvimento e licenciamento de software customizável",
    description: "Desenvolvimento e licenciamento de programas de computador customizáveis",
  },
  {
    value: "6204-0/00",
    label: "6204-0/00 — Consultoria em tecnologia da informação (TI)",
    description: "Consultoria em tecnologia da informação",
  },
  {
    value: "6209-1/00",
    label: "6209-1/00 — Suporte técnico, manutenção e outros serviços em TI",
    description: "Suporte técnico, manutenção e outros serviços em tecnologia da informação",
  },
  {
    value: "6920-6/01",
    label: "6920-6/01 — Atividades de contabilidade",
    description: "Atividades de contabilidade",
  },
  {
    value: "7020-4/00",
    label: "7020-4/00 — Atividades de consultoria em gestão empresarial",
    description:
      "Atividades de consultoria em gestão empresarial, exceto consultoria técnica específica",
  },
  {
    value: "7319-0/02",
    label: "7319-0/02 — Promoção de vendas e marketing",
    description: "Promoção de vendas",
  },
  {
    value: "8219-9/99",
    label: "8219-9/99 — Serviços combinados de escritório e apoio administrativo",
    description:
      "Preparação de documentos e serviços especializados de apoio administrativo não especificados",
  },
  {
    value: "8599-6/04",
    label: "8599-6/04 — Treinamento em desenvolvimento profissional e gerencial",
    description: "Treinamento em desenvolvimento profissional e gerencial",
  },
  {
    value: "8630-5/03",
    label: "8630-5/03 — Atividade médica ambulatorial (consultas)",
    description: "Atividade médica ambulatorial restrita a consultas",
  },
  {
    value: "8630-5/04",
    label: "8630-5/04 — Atividade odontológica",
    description: "Atividade odontológica",
  },
  {
    value: "9602-5/01",
    label: "9602-5/01 — Cabeleireiros, manicure e pedicure",
    description: "Cabeleireiros, manicure e pedicure",
  },
  {
    value: "1091-1/02",
    label: "1091-1/02 — Fabricação de produtos de padaria e confeitaria",
    description:
      "Fabricação de produtos de padaria e confeitaria com predominância de produção própria",
  },
  {
    value: "1412-6/01",
    label: "1412-6/01 — Confecção de peças do vestuário",
    description:
      "Confecção de peças de vestuário, exceto roupas íntimas e as confeccionadas sob medida",
  },
  {
    value: "0111-3/01",
    label: "0111-3/01 — Cultivo de arroz (produtor rural)",
    description: "Cultivo de arroz",
  },
  {
    value: "0151-2/01",
    label: "0151-2/01 — Criação de bovinos para corte",
    description: "Criação de bovinos para corte",
  },
];
