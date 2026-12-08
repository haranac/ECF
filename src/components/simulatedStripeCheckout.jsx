import { useState } from "react";
import { CheckCircle2, CreditCard, LockKeyhole } from "lucide-react";

const digits = (value) => value.replace(/\D/g, "");

export default function SimulatedStripeCheckout({ amount, onClose, onPaid }) {
  const [form, setForm] = useState({ name: "", number: "", expiry: "", cvc: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const update = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setError("");
  };

  const submit = (event) => {
    event.preventDefault();
    if (
      !form.name.trim() ||
      digits(form.number).length !== 16 ||
      !/^\d{2}\/\d{2}$/.test(form.expiry) ||
      digits(form.cvc).length !== 3
    ) {
      setError("Completa nombre, tarjeta de 16 dígitos, MM/AA y CVC de 3 dígitos.");
      return;
    }
    setSuccess(true);
    onPaid();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-canwash-dark/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-canwash-muted">Stripe</p>
            <h2 className="mt-1 text-2xl font-bold text-canwash-dark">Pago simulado</h2>
          </div>
          <button type="button" onClick={onClose} className="text-2xl text-canwash-muted" aria-label="Cerrar">×</button>
        </div>
        {success ? (
          <div className="mt-8 space-y-4 text-center">
            <CheckCircle2 className="mx-auto text-emerald-600" size={58} />
            <h3 className="text-xl font-bold text-canwash-dark">Pago aprobado</h3>
            <p className="text-sm text-canwash-muted">Se registró una demostración por ${amount.toFixed(2)} MXN.</p>
            <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">No se realizó ningún cargo real.</p>
            <button type="button" onClick={onClose} className="cw-button cw-button-primary">Cerrar</button>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={submit}>
            <div className="flex items-center justify-between rounded-xl bg-canwash-background p-4">
              <span className="text-sm text-canwash-muted">Total a pagar</span>
              <strong className="text-xl text-canwash-dark">${amount.toFixed(2)} MXN</strong>
            </div>
            <p className="rounded-xl border border-canwash-light bg-canwash-cream/50 p-3 text-xs leading-5 text-canwash-dark">
              Usa la tarjeta de prueba <strong>4242 4242 4242 4242</strong>, cualquier fecha futura y CVC 123.
            </p>
            <label className="block text-sm font-semibold text-canwash-dark">Nombre del titular<input className="cw-input mt-1" name="name" value={form.name} onChange={update} placeholder="Sergio Leal" /></label>
            <label className="block text-sm font-semibold text-canwash-dark">Número de tarjeta<div className="relative"><CreditCard size={18} className="absolute left-3 top-3.5 text-canwash-muted" /><input className="cw-input mt-1 pl-10" name="number" value={form.number} onChange={update} placeholder="4242 4242 4242 4242" inputMode="numeric" maxLength={19} /></div></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-canwash-dark">Vencimiento<input className="cw-input mt-1" name="expiry" value={form.expiry} onChange={update} placeholder="MM/AA" maxLength={5} /></label>
              <label className="block text-sm font-semibold text-canwash-dark">CVC<input className="cw-input mt-1" name="cvc" value={form.cvc} onChange={update} placeholder="123" maxLength={3} inputMode="numeric" /></label>
            </div>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <div className="flex items-center justify-between gap-3 border-t border-canwash-light pt-4">
              <span className="flex items-center gap-1 text-xs text-canwash-muted"><LockKeyhole size={14} /> Modo de prueba</span>
              <button type="submit" className="cw-button cw-button-primary">Pagar ${amount.toFixed(2)}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
