import { useField, useFormikContext } from "formik";
import { useEffect, useRef, useState } from "react";

export const TextInput = ({ label, hidden = false, ...props }: any) => {
  const [field, meta] = useField(props);
  const id = props.id || props.name;
  const error = meta.touched && meta.error;
  const [visible, setVisible] = useState(false);

  return (
    <div hidden={hidden}>
      <label className="mb-1 block font-medium" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <input
          className={`min-h-12 w-full scroll-my-36 rounded-lg border px-3 text-base focus-visible:outline-2 focus-visible:outline-gray-900 disabled:bg-gray-100 ${error ? "border-red-700" : "border-gray-300"} ${props.type === "password" ? "pr-24" : ""}`}
          {...field}
          {...props}
          type={visible ? "text" : props.type}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? id + "-error" : undefined}
        />
        {props.type === "password" && (
          <button
            type="button"
            aria-controls={id}
            className="absolute inset-y-0 right-0 px-3 text-sm font-semibold underline"
            onClick={() => setVisible(!visible)}
          >
            {visible ? "Ocultar" : "Mostrar"}
          </button>
        )}
      </div>
      {error && (
        <p
          id={id + "-error"}
          role="alert"
          className="mt-1 text-sm text-red-800"
        >
          {error}
        </p>
      )}
    </div>
  );
};

export function FocusInvalidField() {
  const { submitCount, isValidating, isSubmitting, isValid } =
    useFormikContext();
  const handled = useRef(0);
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (submitCount <= handled.current || isValidating || isSubmitting) return;
    handled.current = submitCount;
    if (!isValid)
      marker.current
        ?.closest("form")
        ?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')
        ?.focus();
  }, [submitCount, isValidating, isSubmitting, isValid]);
  return <span hidden ref={marker} />;
}
