import * as Yup from "yup";

export const profileValidationSchema = Yup.object({
  name: Yup.string().trim().required("Informe seu nome."),
  cpf: Yup.string()
    .transform((value) => value.replace(/\D/g, ""))
    .required("Informe seu CPF.")
    .matches(/^\d{11}$/, "Digite os 11 números do CPF."),
  phone: Yup.string()
    .transform((value) => value.replace(/\D/g, ""))
    .required("Informe seu telefone com DDD.")
    .matches(/^\d{10,11}$/, "Digite um telefone válido com DDD."),
});

export const addressValidationSchema = Yup.object({
  zip: Yup.string()
    .transform((value) => value.replace(/\D/g, ""))
    .required("Informe o CEP.")
    .matches(/^\d{8}$/, "Digite os 8 números do CEP."),
  street: Yup.string().trim().required("Informe a rua ou avenida."),
  number: Yup.number()
    .typeError("Informe um número válido.")
    .integer("Digite um número inteiro.")
    .min(1, "Informe o número do endereço.")
    .required("Informe o número do endereço."),
  district: Yup.string().trim().required("Informe o bairro."),
  city: Yup.string().trim().required("Informe a cidade."),
  state: Yup.string()
    .trim()
    .matches(/^[a-z]{2}$/i, "Use a sigla do estado.")
    .required("Informe o estado."),
  reference: Yup.string(),
});
