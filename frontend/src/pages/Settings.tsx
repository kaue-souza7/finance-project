import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  Fingerprint,
  Info,
  Loader2,
  Mail,
  Moon,
  RefreshCw,
  Send,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Sun,
  SunMoon,
  Trash2,
} from "lucide-react";
import { usePreferences } from "@/contexts/PreferencesContext";
import { useWebAuthn } from "@/webauthn/hooks/useWebAuthn";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { WebAuthnCredentialInfo } from "@/webauthn/types/webauthn";
import {
  getCurrentSubscription,
  getPushPreferences,
  getPushSupport,
  isIosDevice,
  isStandalonePwa,
  sendPushTest,
  subscribeToPush,
  syncSubscriptionWithServer,
  unsubscribeFromPush,
  updatePushPreferences,
} from "@/services/push";
import type { PushPreferences } from "@/types/push";

export function Settings() {
  const { theme, setTheme, density, setDensity } = usePreferences();
  const [updatingApp, setUpdatingApp] = useState(false);

  const handleForceUpdate = async () => {
    setUpdatingApp(true);
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          regs.map(async (reg) => {
            try {
              await reg.update();
            } catch {
              // ignore
            }
            try {
              reg.waiting?.postMessage({ type: "SKIP_WAITING" });
            } catch {
              // ignore
            }
            try {
              await reg.unregister();
            } catch {
              // ignore
            }
          }),
        );
      }
      if ("caches" in window) {
        const names = await caches.keys();
        await Promise.all(names.map((name) => caches.delete(name)));
      }
    } catch {
      // reload anyway
    } finally {
      window.location.reload();
    }
  };

  return (
    <section className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
        Configurações
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Personalize sua experiência.
      </p>

      <div className="mt-6 space-y-6">
        <CardSection title="Aparência">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Escolha entre tema claro, escuro ou automático.
          </p>
          <div className="mt-3 flex gap-3">
            <OptionCard
              icon={<Sun size={20} />}
              label="Claro"
              selected={theme === "light"}
              onClick={() => setTheme("light")}
            />
            <OptionCard
              icon={<Moon size={20} />}
              label="Escuro"
              selected={theme === "dark"}
              onClick={() => setTheme("dark")}
            />
          </div>
        </CardSection>

        <CardSection title="Densidade">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Controle o espaçamento dos elementos na interface.
          </p>
          <div className="mt-3 flex gap-3">
            <OptionCard
              icon={<SunMoon size={20} />}
              label="Confortável"
              selected={density === "comfortable"}
              onClick={() => setDensity("comfortable")}
            />
            <OptionCard
              icon={<SunMoon size={20} />}
              label="Compacto"
              selected={density === "compact"}
              onClick={() => setDensity("compact")}
            />
          </div>
        </CardSection>

        <CardSection title="Aplicativo">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Se o app parecer desatualizado, force uma atualização para carregar a versão mais recente.
          </p>
          <button
            type="button"
            onClick={handleForceUpdate}
            disabled={updatingApp}
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {updatingApp ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            {updatingApp ? "Atualizando..." : "Atualizar aplicativo"}
          </button>
        </CardSection>

        <NotificationsSection />

        <SecuritySection />
      </div>
    </section>
  );
}

const DEFAULT_PUSH_PREFS: PushPreferences = {
  enabled: false,
  dailyMotivation: true,
  dueReminders: true,
  invites: true,
  dailyTime: "09:00",
};

function NotificationsSection() {
  const support = getPushSupport();
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    typeof Notification !== "undefined" ? Notification.permission : "unsupported",
  );
  const [prefs, setPrefs] = useState<PushPreferences>(DEFAULT_PUSH_PREFS);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [hasSubscription, setHasSubscription] = useState(false);
  const timerRef = useRef<number | null>(null);

  const ios = isIosDevice();
  const standalone = isStandalonePwa();
  const showIosTip = ios && !standalone;
  const blocked = permission === "denied";

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const refreshPermission = () => {
    if (typeof Notification !== "undefined") {
      setPermission(Notification.permission);
    }
  };

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const sub = await getCurrentSubscription();
        if (!mounted) return;
        setHasSubscription(Boolean(sub));
        if (sub) {
          void syncSubscriptionWithServer();
        }
      } catch {
        if (mounted) setHasSubscription(false);
      }

      try {
        const remote = await getPushPreferences();
        if (mounted) setPrefs({ ...DEFAULT_PUSH_PREFS, ...remote });
      } catch {
        // mantém defaults locais; backend pode ainda não estar pronto
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const showMessage = (type: "success" | "error" | "info", text: string) => {
    setMessage({ type, text });
  };

  const handleToggleEnabled = async () => {
    if (!support.supported) {
      showMessage("error", "Este navegador não suporta notificações push.");
      return;
    }
    refreshPermission();
    if (typeof Notification !== "undefined" && Notification.permission === "denied") {
      showMessage("error", "As notificações estão bloqueadas no navegador/dispositivo. Libere nas permissões para ativar.");
      return;
    }

    setBusy(true);
    setMessage(null);
    try {
      if (!prefs.enabled) {
        const perm = await Notification.requestPermission();
        setPermission(perm);
        if (perm !== "granted") {
          showMessage("error", "Permissão de notificação não concedida.");
          return;
        }
        await subscribeToPush();
        setHasSubscription(true);
        const saved = await updatePushPreferences({ ...prefs, enabled: true });
        setPrefs({ ...DEFAULT_PUSH_PREFS, ...saved, enabled: true });
        showMessage("success", "Notificações ativadas! Você pode enviar um teste de 30s.");
      } else {
        await unsubscribeFromPush();
        setHasSubscription(false);
        try {
          const saved = await updatePushPreferences({ enabled: false });
          setPrefs((prev) => ({ ...prev, ...saved, enabled: false }));
        } catch {
          setPrefs((prev) => ({ ...prev, enabled: false }));
        }
        showMessage("info", "Notificações desativadas neste dispositivo.");
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : "";
      const msg =
        raw.includes("Web Push não configurado") || raw.includes("503")
          ? "Notificações não configuradas no servidor. No Render, adicione as variáveis VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY e VAPID_SUBJECT e faça um novo deploy."
          : raw || "Não foi possível atualizar as notificações.";
      showMessage("error", msg);
      refreshPermission();
    } finally {
      setBusy(false);
    }
  };

  const handlePrefChange = async (patch: Partial<PushPreferences>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try {
      const saved = await updatePushPreferences(patch);
      setPrefs((prev) => ({ ...prev, ...saved }));
    } catch (err) {
      setPrefs(prefs);
      const msg = err instanceof Error ? err.message : "Não foi possível salvar a preferência.";
      showMessage("error", msg);
    }
  };

  const handleTest = async () => {
    if (!support.supported) {
      showMessage("error", "Este navegador não suporta notificações push.");
      return;
    }
    if (typeof Notification !== "undefined" && Notification.permission !== "granted") {
      showMessage("error", "Ative as notificações antes de testar.");
      return;
    }
    setTestBusy(true);
    setMessage(null);
    try {
      // Garante inscrição atual no backend antes do teste.
      await subscribeToPush();
      setHasSubscription(true);
      await sendPushTest();
      setCountdown(30);
      showMessage("info", "Teste agendado: a notificação deve chegar em cerca de 30 segundos.");
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = window.setInterval(() => {
        setCountdown((prev) => {
          if (prev === null) return null;
          if (prev <= 1) {
            if (timerRef.current) window.clearInterval(timerRef.current);
            timerRef.current = null;
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível agendar o teste.";
      showMessage("error", msg);
    } finally {
      setTestBusy(false);
    }
  };

  const statusLabel = !support.supported
    ? "Não suportado neste navegador"
    : blocked
      ? "Permissão bloqueada"
      : permission === "granted" && (prefs.enabled || hasSubscription)
        ? "Ativas"
        : "Desativadas";

  const statusTone = !support.supported || blocked
    ? "text-amber-600 dark:text-amber-400"
    : permission === "granted" && (prefs.enabled || hasSubscription)
      ? "text-emerald-600 dark:text-emerald-400"
      : "text-slate-500 dark:text-slate-400";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800/50">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
            <Bell size={18} className="text-indigo-600 dark:text-indigo-400" />
            Notificações
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Receba lembretes e novidades do Finance no seu dispositivo.
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${statusTone} bg-slate-100 dark:bg-slate-700/60`}>
          {statusLabel}
        </span>
      </div>

      {loading ? (
        <div className="mt-4 flex items-center justify-center py-6">
          <Loader2 size={20} className="animate-spin text-slate-400" />
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {showIosTip && (
            <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800/50 dark:bg-amber-900/20 dark:text-amber-200">
              <Info size={18} className="mt-0.5 shrink-0" />
              <p>
                No iPhone/iPad, adicione o Finance à Tela de Início para receber notificações (iOS 16.4+). Abra no Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.
              </p>
            </div>
          )}

          {!support.supported && (
            <div className="flex gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
              <ShieldAlert size={18} className="mt-0.5 shrink-0" />
              <p>
                Este navegador/contexto não suporta push.
                {typeof window !== "undefined" && !window.isSecureContext ? " É necessário HTTPS (ou localhost)." : ""}
                {ios && !standalone ? " No iPhone, instale o app na Tela de Início." : ""}
              </p>
            </div>
          )}

          {blocked && (
            <div className="flex gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-800/50 dark:bg-rose-900/20 dark:text-rose-200">
              <BellOff size={18} className="mt-0.5 shrink-0" />
              <p>
                A permissão de notificação está bloqueada. Libere nas configurações do navegador/sistema e tente novamente.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                Ativar notificações do app
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Receba avisos mesmo quando o app estiver fechado (no iPhone, com o app instalado).
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.enabled}
              onClick={() => void handleToggleEnabled()}
              disabled={busy || !support.supported || loading}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-50 ${
                prefs.enabled ? "bg-indigo-600" : "bg-slate-300 dark:bg-slate-600"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  prefs.enabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Tipos de notificação
            </p>
            <PreferenceToggle
              icon={<Sparkles size={16} />}
              label="Mensagem diária de incentivo"
              description="Uma mensagem positiva para manter sua rotina financeira."
              checked={prefs.dailyMotivation}
              disabled={busy || !prefs.enabled}
              onChange={(checked) => void handlePrefChange({ dailyMotivation: checked })}
            />
            <PreferenceToggle
              icon={<Clock size={16} />}
              label="Contas a vencer"
              description="Lembretes quando houver despesas próximas do vencimento."
              checked={prefs.dueReminders}
              disabled={busy || !prefs.enabled}
              onChange={(checked) => void handlePrefChange({ dueReminders: checked })}
            />
            <PreferenceToggle
              icon={<Mail size={16} />}
              label="Convites"
              description="Avisos quando alguém compartilhar uma lista ou organização com você."
              checked={prefs.invites}
              disabled={busy || !prefs.enabled}
              onChange={(checked) => void handlePrefChange({ invites: checked })}
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/40">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Testar notificação
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Envia uma notificação real em 30 segundos. No iPhone, o app precisa estar instalado na Tela de Início; no Mac, o navegador precisa estar aberto.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleTest()}
                disabled={testBusy || busy || !support.supported || countdown !== null && countdown > 0}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
              >
                {testBusy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                {countdown !== null && countdown > 0 ? `Enviando em ${countdown}s` : "Testar notificação"}
              </button>
            </div>

            {countdown !== null && (
              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <BellRing size={14} className={countdown > 0 ? "animate-pulse text-indigo-500" : "text-emerald-500"} />
                    {countdown > 0 ? "Aguardando envio da notificação..." : "Notificação enviada! Confira o sistema."}
                  </span>
                  <span>{countdown > 0 ? `${countdown}s` : "Pronto"}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-1000 ease-linear"
                    style={{ width: `${((30 - Math.max(0, countdown)) / 30) * 100}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {message && (
            <div
              className={`flex gap-2 rounded-lg p-3 text-sm ${
                message.type === "success"
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
                  : message.type === "error"
                    ? "bg-rose-50 text-rose-700 dark:bg-rose-900/20 dark:text-rose-300"
                    : "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-300"
              }`}
            >
              {message.type === "success" ? (
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              ) : message.type === "error" ? (
                <ShieldAlert size={16} className="mt-0.5 shrink-0" />
              ) : (
                <Info size={16} className="mt-0.5 shrink-0" />
              )}
              <p>{message.text}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PreferenceToggle({
  icon,
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={`flex items-start gap-3 rounded-lg border border-slate-200 p-3 transition-colors dark:border-slate-700 ${
        disabled ? "opacity-60" : "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
      }`}
    >
      <span className="mt-0.5 text-slate-500 dark:text-slate-400">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">{label}</span>
        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{description}</span>
      </span>
      <span className="relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center">
        <input
          type="checkbox"
          className="peer sr-only"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="h-6 w-11 rounded-full bg-slate-300 transition-colors peer-checked:bg-indigo-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500/30 dark:bg-slate-600" />
        <span className="absolute left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

function SecuritySection() {
  const [creds, setCreds] = useState<WebAuthnCredentialInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const { register, listCredentials, removeCredential } = useWebAuthn();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listCredentials();
      setCreds(data);
    } catch {
      setCreds([]);
    } finally {
      setLoading(false);
    }
  }, [listCredentials]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRegister = async () => {
    try {
      const id = await register();
      if (id) await load();
    } catch {
      // erro silencioso — usuario ja foi notificado pelo hook
    }
  };

  const handleRemove = async (credentialId: string) => {
    setRemovingId(credentialId);
    try {
      await removeCredential(credentialId);
      setCreds((prev) => prev.filter((c) => c.id !== credentialId));
      if (creds.length <= 1) {
        localStorage.removeItem("webauthn_device");
      }
    } catch {
      // erro silencioso
    } finally {
      setRemovingId(null);
      setConfirmDelete(null);
    }
  };

  return (
    <>

      <ConfirmDialog
        open={confirmDelete !== null}
        title="Remover dispositivo"
        message="Tem certeza que deseja remover este dispositivo? O login biométrico será desativado nele."
        loading={removingId === confirmDelete}
        onConfirm={() => confirmDelete && handleRemove(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
      />


    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800/50">
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
        <Fingerprint size={18} className="text-indigo-600 dark:text-indigo-400" />
        Segurança
      </h2>

      {loading ? (
        <div className="mt-4 flex items-center justify-center py-4">
          <Loader2 size={20} className="animate-spin text-slate-400" />
        </div>
      ) : creds.length === 0 ? (
        <div className="mt-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Nenhum dispositivo cadastrado para login biométrico.
          </p>
          <button
            onClick={handleRegister}
            className="mt-3 flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-medium text-white hover:from-indigo-500 hover:to-violet-500"
          >
            <Fingerprint size={16} />
            Cadastrar dispositivo
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Dispositivos com acesso biométrico:
          </p>
          {creds.map((cred) => (
            <div
              key={cred.id}
              className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/30"
            >
              <div className="flex items-center gap-3">
                <Smartphone size={18} className="text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {cred.deviceName || "Dispositivo"}
                  </p>
                  <p className="text-xs text-slate-400">
                    {cred.lastUsedAt
                      ? `Último acesso: ${new Date(cred.lastUsedAt).toLocaleDateString("pt-BR")}`
                      : `Cadastrado em ${new Date(cred.createdAt).toLocaleDateString("pt-BR")}`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setConfirmDelete(cred.id)}
                disabled={removingId === cred.id}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/20"
                aria-label="Remover dispositivo"
              >
                {removingId === cred.id ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Trash2 size={16} />
                )}
              </button>
            </div>
          ))}
          <button
            onClick={handleRegister}
            className="mt-2 flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-slate-400 hover:text-slate-800 dark:border-slate-600 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <Fingerprint size={16} />
            Cadastrar novo dispositivo
          </button>
        </div>
      )}
    </div>
    </>
  );
}

function CardSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800/50">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
        {title}
      </h2>
      {children}
    </div>
  );
}

function OptionCard({
  icon,
  label,
  selected,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-1 items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium transition-all ${
        selected
          ? "border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500 dark:text-white"
          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-500"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
