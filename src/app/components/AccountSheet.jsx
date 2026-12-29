// ════════════════════════════════════════════════════════════════════════════
//  MOTORSPHERE · AccountSheet — cuenta de usuario + panel de personalización
//  Tres modos según configuración/estado:
//   · Sin Supabase configurado → "modo local": perfil y preferencias en
//     localStorage, con instrucciones para activar cuentas en la nube.
//   · Configurado, sin sesión  → crear cuenta / iniciar sesión (email,
//     Google, GitHub) + recuperación de contraseña.
//   · Con sesión               → editar perfil, cambiar contraseña, cerrar sesión.
//  Las preferencias (favoritos, tamaño de texto, animaciones) funcionan
//  SIEMPRE en local y se sincronizan a user_metadata si hay sesión.
// ════════════════════════════════════════════════════════════════════════════
import { useState, useEffect, useRef } from "react";
import DrawerShell, { DrawerHeader } from "./DrawerShell.jsx";
import { useAuth } from "../useAuth.js";
import { useProfile } from "../useProfile.js";
import { useSubscription } from "../useSubscription.js";
import { claveDeError } from "../erroresAuth.js";
import { SEARCH_DATA } from "../../data/searchData.js";
import { LEGAL, LEGAL_KEYS, ULTIMA_REVISION } from "../../data/legal.js";
import {
  validaFormulario, pareceBot, demasiadoRapido,
  anotaIntento, limpiaIntentos, estadoLimite, MIN_PASSWORD,
} from "../validacion.js";
import { IDIOMAS } from "../../data/idiomas.js";
import Flag from "./Flag.jsx";
import { useI18n } from "../../i18n/contexto.js";

const inputStyle = { width:"100%", padding:"9px 11px", background:"var(--c-surface3)",
  border:"1px solid var(--c-line)", color:"var(--c-text)", fontSize:13, outline:"none" };
const btnGold = { width:"100%", padding:"10px", background:"var(--c-goldSurface)", color:"var(--c-onGold)",
  border:"none", cursor:"pointer", fontSize:13, fontWeight:700 };
const btnGhost = { width:"100%", padding:"9px", background:"var(--c-surface2)", color:"var(--c-text)",
  border:"1px solid var(--c-line)", cursor:"pointer", fontSize:13, fontWeight:600 };
const Label = ({ children }) => <div className="ms-label" style={{ fontSize:9, margin:"14px 0 5px" }}>{children}</div>;

// Deduplicado obligatorio: muchos pilotos corren en más de una categoría (Palou
// en IndyCar e IMSA, van der Linde en DTM e IMSA…) y sin esto el <datalist>
// repetía la clave de React. Lo mismo con los circuitos, que aparecen una vez
// por cada serie que los visita.
const unicos = (tipo) =>
  [...new Set(SEARCH_DATA.filter(d => d.type === tipo).map(d => d.name).filter(Boolean))];

const DRIVERS  = unicos("piloto");
const TEAMS    = unicos("equipo");
const CIRCUITS = unicos("circuito");

// A nivel de módulo (no dentro del render): si se definiera dentro de PrefsTab
// se recrearía el componente en cada pulsación y el input perdería el foco.
function FavPicker({ label, listId, options, value, onChange, placeholder }) {
  return (
    <>
      <Label>{label}</Label>
      <input style={inputStyle} list={listId} value={value} placeholder={placeholder}
        onChange={e => onChange(e.target.value)} />
      <datalist id={listId}>{options.map(o => <option key={o} value={o} />)}</datalist>
    </>
  );
}

export default function AccountSheet({ onClose, prefs, setPrefs, isDark, toggleTheme }) {
  const auth = useAuth();
  const { t } = useI18n();
  const [tab, setTab] = useState("account");
  const initials = (prefs.displayName || "").trim().split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <DrawerShell ariaLabel={t("topbar.account")} onClose={onClose}>
      <DrawerHeader onClose={onClose}
        icon={<span style={{ fontWeight:800, fontSize:15 }}>{initials || "👤"}</span>}
        iconBg="var(--c-gold)">
        <div className="ms-truncate" style={{ fontSize:18, fontWeight:700 }}>
          {prefs.displayName || t("account.defaultName")}
        </div>
        <div className="ms-truncate" style={{ fontSize:12, color:"var(--c-textDim)", marginTop:2 }}>
          {auth.status === "authed" ? auth.user?.email
            : auth.status === "disabled" ? t("account.localMode")
            : t("account.noSession")}
        </div>
      </DrawerHeader>

      {/* Pestañas */}
      <div role="tablist" style={{ display:"flex", gap:16, padding:"0 20px", borderBottom:"1px solid var(--c-line)" }}>
        {[["account",t("account.tabs.account")],["prefs",t("account.tabs.prefs")],["legal",t("account.tabs.legal")]].map(([id,label]) => {
          const on = tab === id;
          return (
            <button key={id} role="tab" aria-selected={on} onClick={() => setTab(id)}
              style={{ position:"relative", padding:"10px 0", background:"none", border:"none", cursor:"pointer",
                fontSize:12, fontWeight:on?700:500, color:on?"var(--c-text)":"var(--c-textDim)" }}>
              {label}
              {on && <span style={{ position:"absolute", left:0, right:0, bottom:-1, height:2, background:"var(--c-gold)" }} />}
            </button>
          );
        })}
      </div>

      <div style={{ flex:1, overflowY:"auto", padding:"16px 20px" }}>
        {tab === "account" ? <AccountTab auth={auth} prefs={prefs} setPrefs={setPrefs} t={t} />
          : tab === "legal" ? <LegalTab t={t} />
          : <PrefsTab prefs={prefs} setPrefs={setPrefs} isDark={isDark} toggleTheme={toggleTheme} auth={auth} t={t} />}
      </div>
    </DrawerShell>
  );
}

// A nivel de módulo (no dentro del render de AccountTab): si se definiera
// dentro, React vería un componente nuevo en cada render, lo remontaría y
// el role="alert" podría anunciar el mismo error más de una vez.
function FieldError({ campo, tocado, errores, t }) {
  if (!tocado[campo] || !errores[campo]) return null;
  return (
    <div id={`err-${campo}`} role="alert"
      style={{ fontSize:11, color:"var(--c-red)", marginTop:4 }}>
      {t(errores[campo], { min: MIN_PASSWORD })}
    </div>
  );
}

// ── Pestaña Cuenta ────────────────────────────────────────────────────────────
function AccountTab({ auth, prefs, setPrefs, t }) {
  const perfil = useProfile(auth.user);
  const sub = useSubscription();
  const [mode, setMode] = useState("login"); // login | register | reset
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [name, setName] = useState("");
  const [newPass, setNewPass] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [errores, setErrores] = useState({});
  const [tocado, setTocado] = useState({});
  // Campo trampa: está oculto, así que si llega con algo es un bot.
  const [trampa, setTrampa] = useState("");
  // Momento en que se abrió el formulario, para descartar envíos instantáneos.
  const abiertoEn = useRef(Date.now());
  useEffect(() => { abiertoEn.current = Date.now(); setErrores({}); setTocado({}); }, [mode]);

  // Al iniciar sesión: hidrata el nombre local desde la nube. Manda el perfil
  // —es el que ven los demás, así que es el que cuenta— y si la migración aún
  // no está aplicada se cae en user_metadata, que es como funcionaba antes.
  useEffect(() => {
    if (auth.status !== "authed") return;
    const dn = perfil.perfil?.nombre || auth.user?.user_metadata?.display_name;
    if (dn && dn !== prefs.displayName) setPrefs({ displayName: dn });
  }, [auth.status, perfil.perfil?.nombre]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn) => {
    setBusy(true); setMsg("");
    const res = await fn();
    setBusy(false);
    // res.error es una CLAVE de i18n, no un texto: useAuth traduce lo que
    // devuelve Supabase (ver erroresAuth.js) para no enseñar «Invalid login
    // credentials» a quien tiene la app en italiano.
    if (res?.error) setMsg(`⚠ ${t(claveDeError(res.error))}`);
    return res;
  };

  /**
   * Comprueba el formulario antes de llamar a Supabase. Devuelve false si no
   * hay que seguir. Primero las trampas para bots, que no gastan petición.
   */
  const puedeEnviar = () => {
    if (pareceBot(trampa) || demasiadoRapido(abiertoEn.current)) {
      // No se dice qué ha saltado: a un bot no se le explica el filtro, y a una
      // persona que de verdad teclee así de rápido le basta con reintentar.
      setMsg(t("account.tryAgain"));
      return false;
    }
    const limite = estadoLimite();
    if (limite.bloqueado) {
      setMsg(t("account.tooManyTries", { min: Math.ceil(limite.restanMs / 60000) }));
      return false;
    }
    const { ok, errores: errs } = validaFormulario(mode, { email, pass, nombre: name });
    setErrores(errs);
    setTocado({ email: true, pass: true, nombre: true });
    if (!ok) return false;
    anotaIntento();
    return true;
  };

  /** Revalida un campo al salir de él, para avisar antes de pulsar el botón. */
  const alSalir = (campo) => () => {
    setTocado(p => ({ ...p, [campo]: true }));
    const { errores: errs } = validaFormulario(mode, { email, pass, nombre: name });
    setErrores(e => ({ ...e, [campo]: errs[campo] }));
  };

  const enviar = (accion) => (ev) => {
    ev?.preventDefault();
    if (!puedeEnviar()) return;
    run(accion).then(r => {
      if (!r?.error) limpiaIntentos();   // un acierto borra el contador
      return r;
    });
  };

  if (auth.status === "disabled") return (
    <>
      <div style={{ fontSize:13, color:"var(--c-textDim)", lineHeight:1.6 }}>
        {t("account.localModeIntro")}
      </div>
      <Label>{t("account.yourName")}</Label>
      <input style={inputStyle} value={prefs.displayName} placeholder={t("account.namePlaceholder")}
        onChange={e => setPrefs({ displayName: e.target.value })} />
    </>
  );

  if (auth.status === "loading") return (
    <div style={{ padding:"30px 0", textAlign:"center", color:"var(--c-textDim)", fontSize:13 }}>{t("account.checkingSession")}</div>
  );

  if (auth.status === "recovery") return (
    <>
      <div style={{ fontSize:13, color:"var(--c-textDim)", marginBottom:4 }}>
        {t("account.setNewPassword")}
      </div>
      <Label>{t("account.newPassword")}</Label>
      <input style={inputStyle} type="password" value={newPass} onChange={e => setNewPass(e.target.value)} />
      <div style={{ marginTop:14 }}>
        <button style={btnGold} disabled={busy || newPass.length < MIN_PASSWORD}
          onClick={() => run(() => auth.updatePassword(newPass)).then(r => !r?.error && setMsg(t("account.passwordUpdated")))}>
          {t("account.savePassword")}
        </button>
      </div>
      {msg && <div style={{ marginTop:10, fontSize:12, color:"var(--c-textDim)" }}>{msg}</div>}
    </>
  );

  if (auth.status === "authed") return (
    <>
      {sub.isAdmin && (
        <div className="ms-label" style={{ display:"inline-block", marginBottom:10, padding:"3px 8px", fontSize:9,
          color:"var(--c-onGold)", background:"var(--c-goldSurface)" }}>{t("account.adminBadge")}</div>
      )}
      <Label>{t("account.visibleName")}</Label>
      {/* Se guarda en el perfil (public.usuario) además de en user_metadata:
          user_metadata es privado y los compañeros de liga no pueden leerlo,
          así que sin el perfil el nombre nuevo nunca llegaría a las ligas. */}
      <input style={inputStyle} value={prefs.displayName} maxLength={30}
        onChange={e => setPrefs({ displayName: e.target.value })}
        onBlur={() => { if (prefs.displayName?.trim()) perfil.cambiarNombre(prefs.displayName); }} />
      <Label>{t("account.changePassword")}</Label>
      <input style={inputStyle} type="password" placeholder={t("account.newPasswordPlaceholder")}
        value={newPass} onChange={e => setNewPass(e.target.value)} />
      <div style={{ marginTop:10 }}>
        <button style={btnGhost} disabled={busy || newPass.length < MIN_PASSWORD}
          onClick={() => run(() => auth.updatePassword(newPass)).then(r => { if (!r?.error) { setMsg(t("account.passwordUpdated")); setNewPass(""); } })}>
          {t("account.updatePassword")}
        </button>
      </div>
      <div style={{ marginTop:22 }}>
        <button style={{ ...btnGhost, borderColor:"var(--c-red)", color:"var(--c-red)" }}
          disabled={busy} onClick={() => run(() => auth.signOut())}>
          {t("account.signOut")}
        </button>
      </div>
      {msg && <div style={{ marginTop:10, fontSize:12, color:"var(--c-textDim)" }}>{msg}</div>}
    </>
  );

  // status === "anon" → iniciar sesión / crear cuenta / recuperar
  return (
    <>
      <div style={{ display:"flex", gap:6, marginBottom:4 }}>
        {[["login",t("account.login")],["register",t("account.register")]].map(([id,label]) => (
          <button key={id} type="button" onClick={() => { setMode(id); setMsg(""); }}
            style={{ flex:1, padding:"7px", background:mode===id?"var(--c-surface3)":"transparent",
              border:"1px solid", borderColor:mode===id?"var(--c-gold)":"var(--c-line)",
              color:mode===id?"var(--c-text)":"var(--c-textDim)", cursor:"pointer", fontSize:12, fontWeight:mode===id?700:500 }}>
            {label}
          </button>
        ))}
      </div>

      {/* Va en <form> para que Intro envíe y para que el gestor de contraseñas
          reconozca el conjunto. El botón ya no se deshabilita por campos
          incompletos: deshabilitado no explica QUÉ falta, así que se deja
          pulsable y el error aparece junto al campo. */}
      <form noValidate onSubmit={enviar(
        mode === "login"    ? () => auth.signInEmail(email, pass)
      : mode === "register" ? () => auth.signUpEmail(email, pass, name)
                                      .then(r => { if (r?.needsVerification) setMsg(t("account.accountCreated")); return r; })
                            : () => auth.resetPassword(email)
                                      .then(r => { if (!r?.error) setMsg(t("account.resetSent")); return r; })
      )}>
        {/* Campo trampa: invisible y fuera del recorrido de teclado y de los
            lectores de pantalla. Una persona nunca lo rellena. */}
        <div aria-hidden="true"
          style={{ position:"absolute", left:"-9999px", width:1, height:1, overflow:"hidden" }}>
          <label>No rellenar
            <input tabIndex={-1} autoComplete="off" value={trampa}
              onChange={e => setTrampa(e.target.value)} />
          </label>
        </div>

        {mode === "register" && (<><Label>{t("account.name")}</Label>
          <input style={inputStyle} value={name} autoComplete="nickname" maxLength={30}
            aria-invalid={!!(tocado.nombre && errores.nombre)}
            aria-describedby={tocado.nombre && errores.nombre ? "err-nombre" : undefined}
            onBlur={alSalir("nombre")}
            onChange={e => setName(e.target.value)} />
          <FieldError campo="nombre" tocado={tocado} errores={errores} t={t} /></>)}

        <Label>{t("account.email")}</Label>
        <input style={inputStyle} type="email" value={email} required
          autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck="false"
          aria-invalid={!!(tocado.email && errores.email)}
          aria-describedby={tocado.email && errores.email ? "err-email" : undefined}
          onBlur={alSalir("email")}
          onChange={e => setEmail(e.target.value)} />
        <FieldError campo="email" tocado={tocado} errores={errores} t={t} />

        {mode !== "reset" && (<><Label>{t("account.password")}</Label>
          <input style={inputStyle} type="password" value={pass} required
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            minLength={mode === "register" ? MIN_PASSWORD : undefined}
            aria-invalid={!!(tocado.pass && errores.pass)}
            aria-describedby={tocado.pass && errores.pass ? "err-pass" : undefined}
            onBlur={alSalir("pass")}
            onChange={e => setPass(e.target.value)} />
          <FieldError campo="pass" tocado={tocado} errores={errores} t={t} />
          {mode === "register" && !errores.pass && (
            <div style={{ fontSize:11, color:"var(--c-textMuted)", marginTop:4 }}>
              {t("valida.passPista", { min: MIN_PASSWORD })}
            </div>
          )}</>)}

      <div style={{ marginTop:14, display:"flex", flexDirection:"column", gap:8 }}>
        {mode === "login" && (
          <button type="submit" style={btnGold} disabled={busy}>{t("account.enter")}</button>
        )}
        {mode === "register" && (
          <button type="submit" style={btnGold} disabled={busy}>{t("account.register")}</button>
        )}
        {mode === "reset" && (
          <button type="submit" style={btnGold} disabled={busy}>{t("account.sendResetLink")}</button>
        )}
        <button type="button" style={btnGhost} disabled={busy} onClick={() => run(() => auth.signInOAuth("google"))}>
          {t("account.continueGoogle")}
        </button>
        <button type="button" style={btnGhost} disabled={busy} onClick={() => run(() => auth.signInOAuth("github"))}>
          {t("account.continueGithub")}
        </button>
      </div>
      </form>

      {mode === "login" && (
        <button type="button" onClick={() => { setMode("reset"); setMsg(""); }}
          style={{ marginTop:12, background:"none", border:"none", cursor:"pointer", fontSize:12, color:"var(--c-textDim)", textDecoration:"underline", padding:0 }}>
          {t("account.forgotPassword")}
        </button>
      )}
      {msg && (
        msg.startsWith("⚠")
          ? <div style={{ marginTop:12, fontSize:12, color:"var(--c-textDim)", lineHeight:1.5 }}>{msg}</div>
          : <div style={{ marginTop:14, padding:"11px 13px", border:"1px solid var(--c-gold)",
              background:"rgba(242,202,80,.1)", fontSize:13.5, fontWeight:600, color:"var(--c-text)",
              lineHeight:1.5 }}>{msg}</div>
      )}
    </>
  );
}

// ── Pestaña Legal ─────────────────────────────────────────────────────────────
// Los textos viven en data/legal.js. Son borradores: hasta que se revisen y se
// rellenen los datos del titular, la pestaña lo advierte de forma visible.
const negritas = (t) => t.split(/\*\*(.+?)\*\*/g).map((trozo, i) =>
  i % 2 ? <strong key={i} style={{ color:"var(--c-text)" }}>{trozo}</strong> : trozo);

function LegalTab({ t }) {
  const [doc, setDoc] = useState(null);
  const borrador = ULTIMA_REVISION === "por publicar";

  if (doc) {
    const d = LEGAL[doc];
    return (
      <>
        <button onClick={() => setDoc(null)}
          style={{ display:"flex", alignItems:"center", gap:6, padding:0, marginBottom:14,
            background:"none", border:"none", cursor:"pointer", color:"var(--c-textDim)", fontSize:12 }}>
          {t("account.legal.back")}
        </button>
        <div className="ms-display" style={{ fontSize:19, fontWeight:700 }}>{d.titulo}</div>
        {borrador && (
          <div style={{ margin:"12px 0", padding:"9px 11px", border:"1px solid var(--c-gold)",
            background:"rgba(242,202,80,.08)", fontSize:11.5, lineHeight:1.6, color:"var(--c-textDim)" }}>
            {t("account.legal.draftNotice")}
          </div>
        )}
        {d.secciones.map((s) => (
          <div key={s.h} style={{ marginTop:18 }}>
            <div className="ms-label" style={{ fontSize:9, marginBottom:6 }}>{s.h}</div>
            {s.p?.map((t, i) => (
              <p key={i} style={{ margin:"0 0 8px", fontSize:12.5, lineHeight:1.65, color:"var(--c-textDim)" }}>
                {negritas(t)}
              </p>
            ))}
            {s.lista && (
              <ul style={{ margin:"4px 0 0", paddingLeft:18 }}>
                {s.lista.map((t, i) => (
                  <li key={i} style={{ fontSize:12.5, lineHeight:1.65, color:"var(--c-textDim)", marginBottom:6 }}>
                    {negritas(t)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </>
    );
  }

  return (
    <>
      <div style={{ fontSize:13, color:"var(--c-textDim)", lineHeight:1.6 }}>
        {t("account.legal.intro")}
        {" "}<a href="/sobre" style={{ color:"var(--c-gold)" }}>{t("nav.sobre")}</a>
      </div>
      {borrador && (
        <div style={{ marginTop:14, padding:"10px 12px", border:"1px solid var(--c-gold)",
          background:"rgba(242,202,80,.08)", fontSize:11.5, lineHeight:1.6, color:"var(--c-textDim)" }}>
          {t("account.legal.draftFooter")}
        </div>
      )}
      <div style={{ marginTop:16, display:"flex", flexDirection:"column", gap:8 }}>
        {LEGAL_KEYS.map((k) => (
          <button key={k} onClick={() => setDoc(k)}
            style={{ ...btnGhost, textAlign:"left", padding:"11px 13px" }}>
            <div style={{ fontSize:13, fontWeight:700 }}>{LEGAL[k].titulo}</div>
            <div style={{ fontSize:11, color:"var(--c-textDim)", marginTop:2, fontWeight:400 }}>
              {LEGAL[k].intro}
            </div>
          </button>
        ))}
      </div>
    </>
  );
}

// ── Pestaña Preferencias ──────────────────────────────────────────────────────
function PrefsTab({ prefs, setPrefs, isDark, toggleTheme, auth, t }) {
  const { lang, setLang } = useI18n();
  const save = (patch) => {
    setPrefs(patch);
    // Sincroniza a la nube si hay sesión (best-effort, sin bloquear la UI)
    if (auth.status === "authed") auth.updateProfile({ ms_prefs: { ...prefs, ...patch } });
  };

  return (
    <>
      <Label>{t("account.prefs.theme")}</Label>
      <button style={btnGhost} onClick={toggleTheme}>
        {isDark ? t("account.prefs.themeDark") : t("account.prefs.themeLight")}
      </button>

      <Label>{t("account.prefs.fontSize")}</Label>
      <div style={{ display:"flex", gap:6 }}>
        {[[0.9,"S"],[1,"M"],[1.1,"L"],[1.25,"XL"]].map(([scale,label]) => (
          <button key={label} onClick={() => save({ fontScale: scale })} aria-pressed={prefs.fontScale === scale}
            style={{ flex:1, padding:"8px", background:prefs.fontScale===scale?"var(--c-surface3)":"transparent",
              border:"1px solid", borderColor:prefs.fontScale===scale?"var(--c-gold)":"var(--c-line)",
              color:prefs.fontScale===scale?"var(--c-text)":"var(--c-textDim)", cursor:"pointer",
              fontSize:12, fontWeight:prefs.fontScale===scale?700:500 }}>
            {label}
          </button>
        ))}
      </div>

      <Label>{t("account.prefs.animations")}</Label>
      <button style={btnGhost} aria-pressed={!prefs.reduceMotion}
        onClick={() => save({ reduceMotion: !prefs.reduceMotion })}>
        {prefs.reduceMotion ? t("account.prefs.animOff") : t("account.prefs.animOn")}
      </button>

      <FavPicker label={t("account.prefs.favDriver")}   listId="ms-fav-drivers"  options={DRIVERS}
        value={prefs.favDriver}  onChange={v => save({ favDriver: v })} placeholder={t("account.prefs.favSearchPlaceholder")} />
      <FavPicker label={t("account.prefs.favTeam")}   listId="ms-fav-teams"    options={TEAMS}
        value={prefs.favTeam}    onChange={v => save({ favTeam: v })} placeholder={t("account.prefs.favSearchPlaceholder")} />
      <FavPicker label={t("account.prefs.favCircuit")} listId="ms-fav-circuits" options={CIRCUITS}
        value={prefs.favCircuit} onChange={v => save({ favCircuit: v })} placeholder={t("account.prefs.favSearchPlaceholder")} />

      <Label>{t("account.prefs.uiLanguage")}</Label>
      <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
        {IDIOMAS.map(i => {
          const on = lang === i.code;
          return (
            <button key={i.code} onClick={() => setLang(i.code)} aria-pressed={on}
              style={{ display:"flex", alignItems:"center", gap:7, padding:"7px 11px",
                background:on?"var(--c-surface3)":"transparent", border:"1px solid",
                borderColor:on?"var(--c-gold)":"var(--c-line)",
                color:on?"var(--c-text)":"var(--c-textDim)", cursor:"pointer",
                fontSize:12, fontWeight:on?700:500 }}>
              <Flag emoji={i.flag} size={15} />
              {i.label}
            </button>
          );
        })}
      </div>
      <div style={{ marginTop:8, fontSize:11, color:"var(--c-textMuted)", lineHeight:1.5 }}>
        {t("account.prefs.langNote")}
      </div>

      <Label>{t("account.prefs.notifications")}</Label>
      <div style={{ fontSize:12, color:"var(--c-textDim)", lineHeight:1.5 }}>
        {t("account.prefs.notifNote")}
      </div>
    </>
  );
}
