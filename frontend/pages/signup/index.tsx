import {
  profileValidationSchema,
  addressValidationSchema,
} from "@/lib/customerValidation";
import { useAuth } from "../../components/Context/authContext";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-hot-toast";
import * as Yup from "yup";
import CreateCustomerForm from "@/components/createCustomerForm";
import { saveCustomer } from "@/lib/client";
import Link from "next/link";

const Signup = () => {
  const { customer, setCustomerFromToken } = useAuth();
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const destination =
    useSearchParams().get("redirect") === "/checkout"
      ? "/checkout"
      : "/account";
  const validationSchema = profileValidationSchema
    .concat(addressValidationSchema)
    .shape({
      email: Yup.string()
        .trim()
        .email("Confira o formato do e-mail.")
        .required("Informe seu e-mail."),
      password: Yup.string()
        .min(8, "Use pelo menos 8 caracteres.")
        .max(64, "Use até 64 caracteres.")
        .required("Crie uma senha."),
      confirmPassword: Yup.string()
        .required("Repita a senha.")
        .oneOf([Yup.ref("password")], "As senhas precisam ser iguais."),
    });
  const [initialValues] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    cpf: "",
    phone: "",
    zip: "",
    street: "",
    number: "",
    district: "",
    city: "",
    state: "",
    reference: "",
  });

  useEffect(() => {
    if (customer) {
      router.replace(destination);
    }
    setIsClient(true);
  }, [customer, router, destination]);

  const onSubmit = (customer: any) => {
    const { confirmPassword, ...data } = customer;
    return saveCustomer({
      ...data,
      email: data.email.trim(),
      name: data.name.trim(),
      state: data.state.toUpperCase(),
    })
      .then((res) => {
        const token = (res.headers["authorization"] || res.data?.token || "")
          .replace(/^Bearer\s+/i, "")
          .trim();
        if (!token) {
          router.replace("/login");
          return;
        }
        toast.success("Conta criada com sucesso.");
        localStorage.setItem("access_token", token);
        setCustomerFromToken();
      })
      .catch((err) => {
        toast.error(
          err.response?.status === 409
            ? "Este e-mail já tem uma conta. Tente entrar."
            : "Não foi possível criar sua conta. Confira os dados e tente novamente.",
        );
      });
  };

  return (
    <>
      {isClient ? (
        <div className="md:container xl:max-w-screen-xl mx-auto p-2 py-6 md:px-6 md:py-12 mt-20 md:mt-[8.5rem] min-h-[40vh]">
          <div className="mb-6 rounded-md border border-gray-100 bg-white p-5">
            <p className="text-sm uppercase tracking-wide text-gray-500">
              Cadastro
            </p>
            <h1 className="text-3xl md:text-4xl font-semibold">
              Crie sua conta para comprar
            </h1>
            <p className="mt-2 text-base md:text-lg text-gray-600">
              Esses dados ajudam a loja a confirmar contato, entrega e
              pagamento.
            </p>
            <Link
              href={
                destination === "/checkout"
                  ? "/login?redirect=/checkout"
                  : "/login"
              }
              className="mt-3 min-h-11 items-center inline-flex font-semibold text-black-1000 underline"
            >
              Já tenho conta
            </Link>
          </div>
          <CreateCustomerForm
            onSubmit={onSubmit}
            initialValues={initialValues}
            validationSchema={validationSchema}
          />
        </div>
      ) : (
        ""
      )}
    </>
  );
};

export default Signup;
