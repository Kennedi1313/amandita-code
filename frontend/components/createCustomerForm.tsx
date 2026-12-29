import { Form, Formik } from "formik";
import { cpfMask, phoneMask } from "@/lib/utils";
import { TextInput, FocusInvalidField } from "./textInput";
import { AccountAddressFields } from "./accountAddressFields";
import type { ChangeEvent } from "react";

export default function CreateCustomerForm({
  onSubmit,
  initialValues,
  validationSchema,
}: any) {
  return (
    <Formik
      initialValues={initialValues}
      validationSchema={validationSchema}
      onSubmit={onSubmit}
    >
      {({ isSubmitting, setFieldValue }) => (
        <Form noValidate className="mx-auto max-w-4xl">
          <FocusInvalidField />
          <div className="grid gap-6 md:grid-cols-2">
            <section className="space-y-4 rounded-2xl bg-white p-4">
              <h2 className="text-xl font-semibold">Seus dados</h2>
              <TextInput
                label="Nome completo"
                name="name"
                autoComplete="name"
              />
              <TextInput
                label="E-mail"
                name="email"
                type="email"
                autoComplete="email"
              />
              <TextInput
                label="Senha (8 a 64 caracteres)"
                name="password"
                type="password"
                autoComplete="new-password"
              />
              <TextInput
                label="Confirme a senha"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
              />
              <TextInput
                label="CPF"
                name="cpf"
                inputMode="numeric"
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setFieldValue("cpf", cpfMask(e.target.value))
                }
              />
              <TextInput
                label="Telefone com DDD"
                name="phone"
                type="tel"
                autoComplete="tel"
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setFieldValue("phone", phoneMask(e.target.value))
                }
              />
            </section>
            <section className="space-y-4 rounded-2xl bg-white p-4">
              <h2 className="text-xl font-semibold">Endereço de entrega</h2>
              <AccountAddressFields />
            </section>
          </div>
          <button
            disabled={isSubmitting}
            className="mt-6 min-h-12 w-full rounded-xl bg-gray-950 font-semibold text-white disabled:opacity-60"
            type="submit"
          >
            {isSubmitting ? "Criando conta…" : "Criar minha conta"}
          </button>
        </Form>
      )}
    </Formik>
  );
}
