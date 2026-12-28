// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · CreditoFoto — atribución de las imágenes de Wikimedia
//
//  CC BY y CC BY-SA, que cubren casi todo Commons, obligan a nombrar al autor
//  y a decir la licencia. Un atributo `title` no vale: solo aparece al dejar
//  el ratón encima y en móvil no existe. Tiene que verse.
//
//  Se queda con lo que haya: si Commons no devolvió autor, al menos enlaza al
//  artículo; nunca se inventa una autoría.
// ════════════════════════════════════════════════════════════════════════════
import { useI18n } from "../../i18n/contexto.js";

/**
 * @param {{wiki: {page?:string, title?:string, autor?:string|null,
 *                 licencia?:string|null, licenciaUrl?:string|null}|null,
 *          sobreImagen?: boolean}} props
 */
export default function CreditoFoto({ wiki, sobreImagen = false }) {
  const { t } = useI18n();
  if (!wiki?.page) return null;

  const partes = [];
  if (wiki.autor) partes.push(wiki.autor);
  if (wiki.licencia) partes.push(wiki.licencia);
  // Sin autor ni licencia queda «Wikimedia Commons», que al menos dice de
  // dónde sale y lleva al artículo donde sí está el detalle completo.
  const texto = partes.length ? partes.join(" · ") : t("foto.fuente");

  const base = {
    fontSize: 9, lineHeight: 1.4, letterSpacing: ".02em",
    color: sobreImagen ? "#d8d8dc" : "var(--c-textMuted)",
  };
  const encima = sobreImagen ? {
    position: "absolute", bottom: 0, left: 0, right: 0,
    padding: "3px 7px", background: "linear-gradient(transparent, rgba(0,0,0,.78))",
  } : { display: "block", marginTop: 5 };
  const enlace = { color: "inherit", textDecoration: "none" };
  const externo = { target: "_blank", rel: "noopener noreferrer nofollow" };

  // El texto no se recorta: algunos autores exigen una atribución concreta, y
  // CC pide además enlazar el original y la licencia. Por eso son dos enlaces.
  return (
    <span title={t("foto.credito", { titulo: wiki.title || "", texto })} style={{ ...base, ...encima }}>
      <span aria-hidden="true">📷 </span>
      <a href={wiki.page} {...externo} style={enlace}>{wiki.autor || t("foto.fuente")}</a>
      {wiki.licencia && " · "}
      {wiki.licencia && (wiki.licenciaUrl
        ? <a href={wiki.licenciaUrl} {...externo} style={{ ...enlace, textDecoration: "underline" }}>{wiki.licencia}</a>
        : wiki.licencia)}
    </span>
  );
}
