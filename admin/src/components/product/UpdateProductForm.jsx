import ProductFormFooter from "./ProductFormFooter.jsx";
import PriceSummary from "./PriceSummary.jsx";
import { photoErrorMessage } from "../../services/photos.js";
import { FormikProvider, useFormik } from "formik";
import * as Yup from "yup";
import {
  Box,
  Button,
  FormLabel,
  Stack,
  Textarea,
  Text,
  VStack,
} from "@chakra-ui/react";
import {
  getProductImagesById,
  getSavedProduct,
  updateProduct,
} from "../../services/product-client.js";
import {
  errorNotification,
  successNotification,
} from "../../services/notification.js";
import { useEffect, useRef, useState } from "react";
import { getCategories } from "../../services/client.js";
import { FiSave } from "react-icons/fi";
import PriceInput from "./PriceInput.jsx";
import MyTextInput from "./MyTextInput.jsx";

import MyDropzone from "./MyDropZone.jsx";
import ProductVariationEditor, {
  prepareSimpleVariationsForSave,
} from "./ProductVariationEditor.jsx";
import CategorySelect from "./CategorySelect.jsx";

const UpdateProductForm = ({ fetchProducts, initialValues, productId }) => {
  let [categories, setCategories] = useState([]);
  const [existingImages, setExistingImages] = useState([]);
  const [newImages, setNewImages] = useState([]);
  const [imagesToDelete, setImagesToDelete] = useState([]);
  const [imageOrder, setImageOrder] = useState(null);
  const [preparing, setPreparing] = useState(false);
  const [saveError, setSaveError] = useState("");
  const appliedCategoryRef = useRef(initialValues.category || "");
  const priceToCents = (value) =>
    Number(String(value || "").replace(/\D/g, ""));

  const validateProductBeforeSave = (updatedProduct, finalVariations) => {
    if (
      import.meta.env.VITE_STAGE !== "true" &&
      existingImages.length + newImages.length === 0
    ) {
      return "Mantenha pelo menos uma imagem do produto.";
    }

    if (!updatedProduct.category) {
      return "Selecione uma categoria.";
    }

    if (productType === "single" && priceToCents(updatedProduct.price) <= 0) {
      return "Informe um preço de venda maior que zero.";
    }

    if (productType === "variable") {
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

  const [imageStatus, setImageStatus] = useState("loading");
  const [reloadImages, setReloadImages] = useState(0);
  useEffect(() => {
    let active = true;
    setImageStatus("loading");
    getProductImagesById(productId)
      .then((res) => {
        if (!active) return;
        setExistingImages(res.data);
        setImageStatus("ready");
      })
      .catch(() => {
        if (active) setImageStatus("failed");
      });
    return () => {
      active = false;
    };
  }, [productId, reloadImages]);

  const formik = useFormik({
    initialValues: { ...initialValues, variations: initialValues.variations ?? [] },
    validationSchema: Yup.object({
      name: Yup.string()
        .trim()
        .max(50, "Use até 50 caracteres no nome")
        .required("Obrigatório"),
      category: Yup.string().required("Obrigatório"),
    }),
    onSubmit: async (updatedProduct, { setSubmitting, resetForm }) => {
      if (preparing || imageStatus !== "ready") {
        setSubmitting(false);
        return;
      }
      setSaveError("");
      setSubmitting(true);

      try {
        const finalVariations =
          productType === "variable"
            ? prepareSimpleVariationsForSave(variationData)
            : [];
        const validationMessage = validateProductBeforeSave(
          updatedProduct,
          finalVariations,
        );

        if (validationMessage) {
          errorNotification("Revise o produto", validationMessage);
          setSubmitting(false);
          return;
        }

        const productData = {
          name: updatedProduct.name.trim(),
          description: updatedProduct.description,
          price: updatedProduct.price === "NaN" ? "0" : updatedProduct.price,
          promo: Number(updatedProduct.promo || 0),
          quantity: Number(updatedProduct.quantity || 0),
          category: updatedProduct.category,
          imagesToDelete: imagesToDelete,
          imageOrder,
          variations: finalVariations,
          weightKg: updatedProduct.weightKg || null,
          widthCm: updatedProduct.widthCm || null,
          heightCm: updatedProduct.heightCm || null,
          lengthCm: updatedProduct.lengthCm || null,
        };

        const formData = new FormData();

        formData.append(
          "product",
          new Blob([JSON.stringify(productData)], {
            type: "application/json",
          }),
        );

        newImages.forEach((file) => {
          formData.append("files", file);
        });

        await updateProduct(productId, formData);
        // Newly created variations receive their permanent IDs on the server.
        const saved = await getSavedProduct(productId).catch(() => null);
        resetForm({
          values: {
            ...updatedProduct,
            name: productData.name,
            variations: saved?.variations ?? finalVariations,
          },
        });

        successNotification(
          "Produto atualizado",
          `${updatedProduct.name} foi atualizado com sucesso.`,
        );
        fetchProducts();
        setNewImages([]);
        setImagesToDelete([]);
        setImageOrder(null);
        setImageStatus("loading");
        setReloadImages((value) => value + 1);
      } catch (err) {
        const message = photoErrorMessage(
          err,
          "Confira os dados e as fotos do produto antes de tentar novamente.",
        );
        setSaveError(message);
        errorNotification("Não foi possível confirmar as alterações", message);
      } finally {
        setSubmitting(false);
      }
    },
  });

  const variationData = formik.values.variations;
  const productType = variationData.length ? "variable" : "single";

  useEffect(() => {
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
    <FormikProvider value={formik}>
      <VStack spacing={"5"} mb={"5"}>
        {imageStatus === "loading" ? (
          <Text role="status">Carregando fotos…</Text>
        ) : imageStatus === "failed" ? (
          <Stack>
            <Text role="alert">
              Não conseguimos carregar as fotos. Tente de novo para editar o
              produto.
            </Text>
            <Button
              type="button"
              onClick={() => setReloadImages((value) => value + 1)}
            >
              Carregar fotos novamente
            </Button>
          </Stack>
        ) : (
          <MyDropzone
            key={reloadImages}
            onOrderChange={setImageOrder}
            existingImages={existingImages}
            setExistingImages={setExistingImages}
            newImages={newImages}
            setNewImages={setNewImages}
            setImagesToDelete={setImagesToDelete}
            preparing={preparing}
            setPreparing={setPreparing}
            disabled={formik.isSubmitting}
          />
        )}
      </VStack>

      <form id="update-product-form" onSubmit={formik.handleSubmit}>
        <Stack as="fieldset" disabled={formik.isSubmitting} minW={0} spacing={"3rem"}>
          {/* CAMPOS BÁSICOS */}
          <Stack p={4} border="1px solid #eee" borderRadius="md">
            <MyTextInput
              label="Nome do produto"
              name="name"
              borderColor="#e4f2d5"
              focusBorderColor="#1f633c"
              type="text"
            />

            <Box>
              <FormLabel htmlFor={"description"}>
                Descrição (opcional)
              </FormLabel>
              <Textarea
                id="description"
                name="description"
                borderColor="#e4f2d5"
                focusBorderColor="#1f633c"
                value={formik.values.description}
                onChange={(e) =>
                  formik.setFieldValue("description", e.target.value)
                }
              />
            </Box>

            <CategorySelect
              categories={categories}
              setCategories={setCategories}
            />
          </Stack>

          {/* VARIAÇÕES */}
          <Stack marginBottom={"3rem"}>
            <Stack p={4} border="1px solid #eee" borderRadius="md">
              {productType === "single" && (
                <>
                  <PriceInput
                    label="Preço de venda"
                    width="100px"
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
                    placeholder="0"
                  />

                  <PriceSummary
                    price={formik.values.price}
                    promo={formik.values.promo}
                  />
                  <MyTextInput
                    label="Quantidade em estoque"
                    name="quantity"
                    min={0}
                    step={1}
                    required
                    type="number"
                    placeholder="0"
                  />
                </>
              )}

              <ProductVariationEditor
                value={variationData}
                initialPrice={formik.values.price}
                initialPromo={formik.values.promo}
                key={reloadImages}
                onChange={(rows) => formik.setFieldValue("variations", rows, false)}
              />
            </Stack>
          </Stack>

          <Stack p={4} border="1px solid #eee" borderRadius="md">
            <Box as="details">
              <Box as="summary" cursor="pointer" fontWeight="medium">
                Peso e medidas do pacote
              </Box>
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
            </Box>
          </Stack>

          {saveError && (
            <Text color="red.700" fontSize="sm" role="alert">
              {saveError}
            </Text>
          )}
          <ProductFormFooter
            productId={productId}
            dirty={
              formik.dirty ||
              newImages.length > 0 ||
              imagesToDelete.length > 0 ||
              imageOrder !== null
            }
            busy={formik.isSubmitting}
            disabled={preparing || imageStatus !== "ready"}
          />
        </Stack>
      </form>
    </FormikProvider>
  );
};

export default UpdateProductForm;
