/** Повідомлення біля поля. id потрібен для aria-describedby у відповідного input. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p className="field-error" id={id} role="alert">
      <span aria-hidden="true">✖ </span>
      {message}
    </p>
  );
}
