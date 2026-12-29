import { useState, useRef, ChangeEvent, FocusEvent } from "react";
import { useFormikContext } from "formik";
import { CustomerForm } from "@/types/CustomerTypes";
import { findAddressByCep } from "@/lib/client";
import { cepMask } from "@/lib/utils";
import { TextInput } from "./textInput";
import Spinner from "./spinner";
import toast from "react-hot-toast";

export const AccountAddressFields = () => {
  const { values, setFieldValue, handleBlur, setValues } =
    useFormikContext<CustomerForm>();
  const [isLookingUpCep, setIsLookingUpCep] = useState(false);

  const pending = useRef(0);
  const lookupAddress = async (event: FocusEvent<HTMLInputElement>) => {
    handleBlur(event);
    const zip = values.zip.replace(/\D/g, "");
    if (zip.length !== 8) return;

    const request = ++pending.current;
    setIsLookingUpCep(true);
    try {
      const response = await findAddressByCep(zip);
      if (request !== pending.current) return;
      if (response.data.erro) {
        toast.error("Não encontramos esse CEP. Confira os números.");
        return;
      }
      const { logradouro, bairro, localidade, uf } = response.data;
      setValues((current) => {
        if (current.zip !== values.zip) return current;
        const next = { ...current };
        for (const [field, value] of Object.entries({
          street: logradouro,
          district: bairro,
          city: localidade,
          state: uf,
        })) {
          const key = field as "street" | "district" | "city" | "state";
          if (value && current[key] === values[key]) next[key] = value;
        }
        return next;
      });
    } catch {
      if (request !== pending.current) return;
      toast.error(
        "Não foi possível consultar o CEP. Você pode preencher o endereço manualmente.",
      );
    } finally {
      if (request === pending.current) setIsLookingUpCep(false);
    }
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <div className="relative">
          <TextInput
            label="CEP"
            name="zip"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={9}
            placeholder="00000-000"
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              pending.current++;
              setIsLookingUpCep(false);
              setFieldValue("zip", cepMask(event.target.value));
            }}
            onBlur={lookupAddress}
          />
          {isLookingUpCep && (
            <span className="absolute bottom-3 right-3">
              <Spinner label="Consultando CEP" />
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-gray-500">
          Ao sair do campo, buscamos rua, bairro e cidade para ajudar no
          preenchimento.
        </p>
      </div>
      <TextInput
        label="Rua ou avenida"
        name="street"
        autoComplete="address-line1"
      />
      <TextInput
        label="Número"
        name="number"
        type="number"
        min="1"
        inputMode="numeric"
      />
      <TextInput label="Bairro" name="district" autoComplete="address-level3" />
      <TextInput label="Cidade" name="city" autoComplete="address-level2" />
      <TextInput
        label="Estado (UF)"
        name="state"
        maxLength={2}
        autoComplete="address-level1"
      />
      <div className="sm:col-span-2">
        <TextInput
          label="Complemento ou ponto de referência (opcional)"
          name="reference"
          autoComplete="address-line2"
        />
      </div>
    </div>
  );
};
