import {
  Spinner,
  Text,
  Input,
  Button,
  Stack,
  Flex,
  Box,
  Select,
  Alert,
  AlertIcon,
  SimpleGrid,
  Icon,
} from "@chakra-ui/react";
import SidebarWithHeader from "./components/shared/SideBar.jsx";
import PageHeader from "./components/shared/PageHeader.jsx";
import { useEffect, useState } from "react";
import {
  getProducts,
  getProductsByCategory,
  getProductsByName,
} from "./services/product-client.js";
import CardWithImage from "./components/product/ProductCard.jsx";
import { errorNotification } from "./services/notification.js";
import CreateProductDrawer from "./components/product/CreateProductDrawer.jsx";
import { useRef } from "react";
import {
  flattenCategoryTree,
  getCategoryPathLabel,
} from "./utils/categoryTree.js";
import Pagination from "./components/product/Pagination.jsx";
import { usePagination } from "./components/context/PaginationContext.jsx";
import { getCategories, getStoreInfo } from "./services/client.js";
import { FiPackage, FiSearch } from "react-icons/fi";

const Product = () => {
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [productsWithSearch, setProductsWithSearch] = useState(products);
  const [loading, setLoading] = useState(false);
  const [err, setError] = useState("");
  const [productListSize, setProductListSize] = useState(0);
  const { currentPage, setCurrentPage } = usePagination();
  let [categories, setCategories] = useState([]);
  const [shippingMeasuresRequired, setShippingMeasuresRequired] = useState(false);

  const [query, setQuery] = useState("");
  const latest = useRef(0);
  const fetchProducts = () => {
    const version = ++latest.current;
    setError("");
    setLoading(true);
    let response;
    if (searchTerm.trim()) {
      response = getProductsByName(searchTerm.trim(), currentPage);
    } else if (category === "") {
      response = getProducts(currentPage);
    } else {
      response = getProductsByCategory(category, currentPage);
    }
    response
      .then((res) => {
        if (version !== latest.current) return;
        setProducts(res.data.content);
        setProductsWithSearch(res.data.content);
        setProductListSize(res.data.totalElements);
      })
      .catch((err) => {
        if (version !== latest.current) return;
        const message =
          err.response?.data?.message || "Falha ao carregar produtos";
        setError(message);
        errorNotification(err.code || "Erro", message);
      })
      .finally(() => {
        if (version === latest.current) setLoading(false);
      });
  };

  useEffect(() => {
    getStoreInfo()
      .then(({ data }) => setShippingMeasuresRequired(data.melhorEnvioEnabled === true))
      .catch(() => {});
    getCategories()
      .then((res) => {
        setCategories(res.data);
      })
      .catch((err) => {
        console.log(err);
      });
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [category, searchTerm, currentPage]);

  const handleCategoryChange = (e) => {
    setCurrentPage(0);
    setQuery("");
    setCategory(e.target.value);
    setSearchTerm("");
    setProducts([]);
    setProductsWithSearch([]);
  };

  useEffect(() => {
    if (!query && !searchTerm) return;
    const timer = setTimeout(() => {
      if (query.trim() !== searchTerm) {
        setCurrentPage(0);
        setSearchTerm(query.trim());
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, searchTerm]);

  return (
    <SidebarWithHeader>
      <Box maxW="7xl" mx="auto" px={{ base: 0, md: 6 }} py={{ base: 3, md: 8 }}>
        <PageHeader title="Produtos">
          <CreateProductDrawer fetchProducts={fetchProducts} />
        </PageHeader>

        <Flex gap={3} mb={5} wrap="wrap">
          <Input
            flex="2 1 230px"
            bg="white"
            type="search"
            placeholder="Buscar produto"
            aria-label="Buscar produto"
            value={query}
            onChange={(e) => {
              setCategory("");
              setQuery(e.target.value);
            }}
          />
          <Select
            flex="1 1 190px"
            bg="white"
            aria-label="Filtrar por categoria"
            onChange={handleCategoryChange}
            value={category}
            placeholder="Todas as categorias"
          >
            {flattenCategoryTree(categories).map(({ category: cat }) => (
              <option key={cat.id} value={cat.path.split("/").pop()}>
                {getCategoryPathLabel(cat, categories)}
              </option>
            ))}
          </Select>
        </Flex>
        {loading && <Spinner color="brand.500" size="sm" />}
        {/* Error Alert */}
        {err && (
          <Alert status="error" mt={4}>
            <AlertIcon />
            {err}
          </Alert>
        )}

        {/* No Products Display */}
        {productsWithSearch.length <= 0 && !loading && !err && (
          <Box
            mt={6}
            border="1px solid"
            borderColor="gray.100"
            borderRadius="md"
            bg="white"
            p={{ base: 4, md: 10 }}
            textAlign="center"
          >
            <Icon
              as={searchTerm || category ? FiSearch : FiPackage}
              boxSize={10}
              color="#1f633c"
            />
            <Text mt={3} fontWeight="bold" fontSize="xl">
              {searchTerm || category
                ? "Nenhum produto encontrado"
                : "Sua vitrine ainda está vazia"}
            </Text>
            <Text mt={1} color="gray.500">
              {searchTerm || category
                ? "Tente limpar os filtros ou buscar por outro nome."
                : "Cadastre seu primeiro produto com nome, fotos, preço e estoque."}
            </Text>
            {(searchTerm || category) && (
              <Button
                mt={4}
                variant="outline"
                colorScheme="brand"
                onClick={() => {
                  setCurrentPage(0);
                  setQuery("");
                  setCategory("");
                  setSearchTerm("");
                }}
              >
                Limpar filtros
              </Button>
            )}
          </Box>
        )}

        {/* Products Display */}
        <Text marginY={"8px"} textColor={"#1f633c"} fontWeight={"semibold"}>
          {productListSize} {productListSize === 1 ? "produto" : "produtos"}
        </Text>
        {productsWithSearch.length > 0 && (
          <>
            <SimpleGrid
              columns={{ base: 1, sm: 2, lg: 3, xl: 4 }}
              spacing={4}
              alignItems="stretch"
            >
              {productsWithSearch.map((product) => (
                <CardWithImage
                  key={product.id}
                  {...product}
                  shippingMeasuresRequired={shippingMeasuresRequired}
                  fetchProducts={fetchProducts}
                />
              ))}
            </SimpleGrid>
            <Pagination
              className="pagination-bar"
              currentPage={currentPage}
              totalCount={productListSize}
              pageSize={8}
              onPageChange={(page) => setCurrentPage(page)}
            />
          </>
        )}
      </Box>
    </SidebarWithHeader>
  );
};

export default Product;
