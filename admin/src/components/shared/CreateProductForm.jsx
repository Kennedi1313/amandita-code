import { photoErrorMessage } from "../../services/photos.js";
import { FormikProvider } from "formik";
import * as Yup from "yup";
import {
  Box,
  Button,
  FormLabel,
  Stack,
  Text,
  Textarea,
  VStack,
} from "@chakra-ui/react";
import {
  getSavedProduct,
  saveProductMultiImage,
} from "../../services/product-client.js";
import {
  successNotification,
  errorNotification,
} from "../../services/notification.js";
import { useEffect, useRef, useState } from "react";
import { useFormik } from "formik";
import { getCategories } from "../../services/client.js";
import { FiPlus } from "react-icons/fi";
import PriceInput from "../product/PriceInput.jsx";
import MyTextInput from "../product/MyTextInput.jsx";
import MySelectInput from "../product/MySelectInput.jsx";
import MyDropzone from "../product/MyDropZone.jsx";
import ProductVariationEditor, {
  prepareSimpleVariationsForSave,
} from "../product/ProductVariationEditor.jsx";
import CategorySelect from "../product/CategorySelect.jsx";

const CreateProductForm = ({ fetchProducts }) => {
  const [existingImages, setExistingImages] = useState([]);
  const [newImages, setNewImages] = useState([]);
  const [imagesToDelete, setImagesToDelete] = useState([]);
  const [preparing, setPreparing] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [categories, setCategories] = useState([]);
  const [variationData, setVariationData] = useState([]);
  const appliedCategoryRef = useRef("");

  const priceToCents = (value) =>
    Number(String(value || "").replace(/\D/g, ""));

  const validateProductBeforeSave = (product, finalVariations) => {
    if (import.meta.env.VITE_STAGE !== "true" && newImages.length === 0) {
      return "Adicione pelo menos uma imagem do produto.";
    }

    if (!product.category) {
      return "Selecione uma categoria.";
    }

    if (product.productType === "single" && priceToCents(product.price) <= 0) {
      return "Informe um preço de venda maior que zero.";
    }

    if (product.productType === "variable") {
      if (finalVariations.length < variationData.length) {
        return "Dê um nome a cada opção ou remova a linha que não vai usar.";
      }

      if (finalVariations.length === 0) {
        return "Adicione pelo menos uma opção de variação.";
      }

      const invalidVariation = finalVariations.find(
        (variation) => priceToCents(variation.price) <= 0,
      );
      if (invalidVariation) {
        return "Todas as variações precisam ter preço maior que zero.";
      }
    }

    return "";
  };

  useEffect(() => {
    getCategories()
      .then((res) => {
        setCategories(res.data);
      })
      .catch(() => {
        errorNotification(
          "Não conseguimos carregar as categorias",
          "Confira sua conexão e reabra o formulário para escolher a categoria.",
        );
      });
  }, []);

  const formik = useFormik({
    initialValues: {
      name: "",
      description: "",
      originalPrice: "",
      price: "0",
      quantity: "0",
      category: "",
      promo: "0",
      productType: "single",
      weightKg: "",
      widthCm: "",
      heightCm: "",
      lengthCm: "",
    },
    validationSchema: Yup.object({
      name: Yup.string()
        .trim()
        .max(50, "Use até 50 caracteres no nome")
        .required("Obrigatório"),
      category: Yup.string().required("Obrigatório"),
    }),
    onSubmit: (product, { setSubmitting, resetForm }) => {
      if (preparing) {
        setSubmitting(false);
        return;
      }
      setSaveError("");
      setSubmitting(true);
      const finalVariations =
        product.productType === "variable"
          ? prepareSimpleVariationsForSave(variationData)
          : [];
      const validationMessage = validateProductBeforeSave(
        product,
        finalVariations,
      );

      if (validationMessage) {
        errorNotification("Revise o produto", validationMessage);
        setSubmitting(false);
        return;
      }

      const productData = {
        name: product.name.trim(),
        description: product.description,
        price: product.price === "NaN" ? "0" : product.price,
        promo: Number(product.promo || 0),
        quantity: Number(product.quantity || 0),
        category: product.category,
        productType: product.productType,
        variations: finalVariations,
        weightKg: product.weightKg || null,
        widthCm: product.widthCm || null,
        heightCm: product.heightCm || null,
        lengthCm: product.lengthCm || null,
      };

      const formData = new FormData();
      formData.append(
        "product",
        new Blob([JSON.stringify(productData)], { type: "application/json" }),
      );
      newImages.forEach((file) => {
        formData.append("files", file);
      });

      return saveProductMultiImage(formData)
        .then(async (id) => {
          const saved = await getSavedProduct(id).catch(() => null);
          if (saved?.published === true) {
            successNotification(
              "Produto publicado",
              `${product.name} já está na sua loja.`,
            );
          } else if (saved?.published === false) {
            successNotification(
              "Produto salvo como pausado",
              "O plano Grátis permite 10 produtos publicados. Pause outro produto para publicar este.",
            );
          } else {
            successNotification(
              "Produto salvo",
              "Confira a publicação na lista de produtos.",
            );
          }
          fetchProducts();
          appliedCategoryRef.current = "";
          resetForm();
          setNewImages([]);
          setExistingImages([]);
          setImagesToDelete([]);
          setVariationData([]);
        })
        .catch((err) => {
          const message = photoErrorMessage(
            err,
            "Confira se o produto apareceu na lista antes de tentar salvar de novo.",
          );
          setSaveError(message);
          errorNotification("Não foi possível confirmar o cadastro", message);
        })
        .finally(() => {
          setSubmitting(false);
        });
    },
  });

  useEffect(() => {
    if (!formik.values.category && categories.length) {
      const initialCategory =
        categories.find((category) => category.path === "/products/produtos") ||
        categories.find(
          (category) =>
            !categories.some((child) => child.parentId === category.id),
        );
      if (initialCategory)
        formik.setFieldValue("category", initialCategory.path.split("/").pop());
      return;
    }
    const selectedCategory = categories.find(
      (category) => category.path.split("/").pop() === formik.values.category,
    );
    if (
      !selectedCategory ||
      appliedCategoryRef.current === formik.values.category
    )
      return;
    appliedCategoryRef.current = formik.values.category;
    ["weightKg", "widthCm", "heightCm", "lengthCm"].forEach((field) => {
      formik.setFieldValue(field, selectedCategory[field] ?? "");
    });
  }, [categories, formik.values.category]);

  return (
    <>
      <FormikProvider value={formik}>
        <VStack mb={"5"}>
          <Text fontWeight="semibold">
            {import.meta.env.VITE_STAGE === "true"
              ? "Fotos opcionais no ambiente de testes"
              : "Fotos do produto (pelo menos uma)"}
          </Text>
          <MyDropzone
            existingImages={existingImages}
            setExistingImages={setExistingImages}
            newImages={newImages}
            setNewImages={setNewImages}
            setImagesToDelete={setImagesToDelete}
            preparing={preparing}
            setPreparing={setPreparing}
            disabled={formik.isSubmitting}
          />
        </VStack>
        <form onSubmit={formik.handleSubmit}>
          <Stack gap={"3rem"}>
            <Stack p={4} border="1px solid #eee" borderRadius="md">
              <MyTextInput
                label="Nome do produto"
                name="name"
                type="text"
                borderColor="#e4f2d5"
                focusBorderColor="#1f633c"
              />

              <Box>
                <FormLabel htmlFor={"description"}>
                  Descrição (opcional)
                </FormLabel>
                <Textarea
                  id="description"
                  name="description"
                  focusBorderColor="#1f633c"
                  borderColor="#e4f2d5"
                  value={formik.values.description}
                  onChange={(e) =>
                    formik.setFieldValue("description", e.target.value)
                  }
                />
              </Box>

              <CategorySelect categories={categories} />
            </Stack>

            <Stack marginBottom={"3rem"}>
              <Stack p={4} border="1px solid #eee" borderRadius="md">
                <MySelectInput
                  label="O cliente escolhe tamanho, cor, sabor ou outra opção?"
                  name="productType"
                  borderColor="#e4f2d5"
                  focusBorderColor="#1f633c"
                  mb={5}
                >
                  <option value="single">Não, vendo uma única versão</option>
                  <option value="variable">
                    Sim, quero cadastrar as opções
                  </option>
                </MySelectInput>

                {/* Só mostra os inputs gerais se não tiver variações */}
                {formik.values.productType === "single" && (
                  <>
                    <PriceInput
                      label="Preço de venda"
                      name="price"
                      value={formik.values.price}
                      onChange={(formattedValue) => {
                        formik.setFieldValue("price", formattedValue);
                      }}
                    />

                    <MyTextInput
                      label="Desconto em % (opcional)"
                      name="promo"
                      min={0}
                      max={100}
                      step={1}
                      type="number"
                      borderColor="#e4f2d5"
                      focusBorderColor="#1f633c"
                      placeholder="0"
                    />

                    <MyTextInput
                      label="Quantidade em estoque"
                      name="quantity"
                      min={0}
                      step={1}
                      required
                      type="number"
                      borderColor="#e4f2d5"
                      focusBorderColor="#1f633c"
                      placeholder="0"
                    />
                  </>
                )}

                {formik.values.productType === "variable" && (
                  <ProductVariationEditor
                    value={variationData}
                    onChange={setVariationData}
                  />
                )}
              </Stack>
            </Stack>

            <Stack p={4} border="1px solid #eee" borderRadius="md">
              <FormLabel mb={0}>Embalagem para envio (opcional)</FormLabel>
              <Text fontSize="sm" color="gray.500">
                As medidas cadastradas na categoria aparecem aqui. Para enviar
                pelo Melhor Envio, confira se os valores correspondem ao produto
                já embalado.
              </Text>
              <Text fontSize="sm" color="orange.700" mt={2}>
                Medidas diferentes das reais podem gerar cobrança adicional.
              </Text>
              <Stack direction={{ base: "column", md: "row" }}>
                <MyTextInput
                  label="Peso (kg)"
                  name="weightKg"
                  type="number"
                  step="0.001"
                  placeholder="Ex.: 0,500"
                />
                <MyTextInput
                  label="Largura (cm)"
                  name="widthCm"
                  type="number"
                  placeholder="Ex.: 20"
                />
                <MyTextInput
                  label="Altura (cm)"
                  name="heightCm"
                  type="number"
                  placeholder="Ex.: 10"
                />
                <MyTextInput
                  label="Comprimento (cm)"
                  name="lengthCm"
                  type="number"
                  placeholder="Ex.: 30"
                />
              </Stack>
            </Stack>

            {saveError && (
              <Text color="red.700" fontSize="sm" role="alert">
                {saveError}
              </Text>
            )}
            <Button
              colorScheme="brand"
              marginTop={"3rem"}
              padding={"1.5rem"}
              type="submit"
              leftIcon={<FiPlus />}
              isLoading={formik.isSubmitting}
              loadingText="Salvando produto…"
              isDisabled={preparing}
            >
              Cadastrar produto
            </Button>
          </Stack>
        </form>
      </FormikProvider>
    </>
  );
};

export default CreateProductForm;
