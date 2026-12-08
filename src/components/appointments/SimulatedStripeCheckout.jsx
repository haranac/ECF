import { useState } from "react";
import { CheckCircle2, CreditCard, LockKeyhole, ShieldCheck } from "lucide-react";
import { Button, Field, Modal, Notice } from "../ui";
import { money } from "../../lib/appointments";

const cleanDigits = (value) => value.replace(/\D/g, "");

export default function SimulatedStripeCheckout({ amount, onClose, onPaid }) {
  const [form, setForm] = useState({
    name: "",
    number: "",
    expiry: "",
    cvc: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setError("");
  };

  const submit = (event) => {
    event.preventDefault();
    const number = cleanDigits(form.number);
    const cvc = cleanDigits(form.cvc);
    const expiry = form.expiry.trim();
    if (!form.name.trim() || number.length !== 16 || !/^\d{2}\/\d{2}$/.test(expiry) || cvc.length !== 3) {
      setError("Completa los datos de prueba: nombre, tarjeta de 16 dígitos, MM/AA y CVC de 3 dígitos.");
      return;
    }
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      setSuccess(true);
      onPaid(Number(amount));
    }, 700);
  };

  return (
    <Modal title="Pago seguro · Stripe simulado" onClose={onClose} busy={busy}>
      {success ? (
        <div className="space-y-5 text-center">
          <CheckCircle2 className="mx-auto text-emerald-600" size={56} />
          <div>
            <h3 className="text-xl font-bold text-canwash-dark">Pago aprobado</h3>
            <p className="mt-2 text-sm text-canwash-muted">
              Se registró una demostración de pago por {money(amount)}.
            </p>
          </div>
          <Notice tone="success">
            Esta es una simulación de Stripe. No se realizó ningún cargo real.
          </Notice>
          <Button onClick={onClose}>Cerrar</Button>
        </div>
      ) : (
        <form className="space-y-5" onSubmit={submit}>
          <div className="flex items-center justify-between rounded-2xl bg-canwash-background p-4">
            <span className="text-sm text-canwash-muted">Total a pagar</span>
            <strong className="text-2xl text-canwash-dark">{money(amount)}</strong>
          </div>
          <Notice>
            <span className="flex items-center gap-2 font-semibold">
              <ShieldCheck size={17} /> Modo demostración
            </span>
            Usa la tarjeta de prueba <strong>4242 4242 4242 4242</strong>.
          </Notice>
          <Field label="Nombre del titular">
            <input className="cw-input" name="name" value={form.name} onChange={update} placeholder="Sergio Leal" autoComplete="cc-name" />
          </Field>
          <Field label="Número de tarjeta">
            <div className="relative">
              <CreditCard size={18} className="pointer-events-none absolute left-3 top-3.5 text-canwash-muted" />
              <input className="cw-input pl-10" name="number" value={form.number} onChange={update} placeholder="4242 4242 4242 4242" inputMode="numeric" autoComplete="cc-number" maxLength={19} />
            </div>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vencimiento">
              <input className="cw-input" name="expiry" value={form.expiry} onChange={update} placeholder="MM/AA" inputMode="numeric" maxLength={5} autoComplete="cc-exp" />
            </Field>
            <Field label="CVC">
              <input className="cw-input" name="cvc" value={form.cvc} onChange={update} placeholder="123" inputMode="numeric" maxLength={3} autoComplete="cc-csc" />
            </Field>
          </div>
          <Notice tone="error">{error}</Notice>
          <div className="flex items-center justify-between gap-3 border-t border-canwash-light/40 pt-5">
            <span className="flex items-center gap-1.5 text-xs text-canwash-muted"><LockKeyhole size={14} /> Entorno de prueba</span>
            <Button busy={busy} disabled={success}>
              Pagar {money(amount)}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
