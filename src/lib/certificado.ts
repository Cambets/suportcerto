// .pfx e .p12 são o mesmo formato (PKCS#12): só muda a extensão. O ERP aceita apenas .pfx,
// então o download do certificado sai sempre como .pfx, sem converter o conteúdo.

/** Nome de download do certificado: tira o prefixo de data do upload e troca .p12 por .pfx. */
export function certificadoDownloadName(pathOrName: string | null | undefined): string {
  const base =
    (pathOrName ?? "")
      .split("/")
      .pop()
      ?.replace(/^\d{10,}_/, "") || "certificado";
  const semExt = base.replace(/\.(pfx|p12)$/i, "");
  return `${semExt || "certificado"}.pfx`;
}
