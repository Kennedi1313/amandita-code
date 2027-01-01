import { Fragment, useEffect, useState } from "react";
import {
  Box,
  Button,
  Flex,
  FormLabel,
  IconButton,
  Input,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Select,
  SimpleGrid,
  Spinner,
  Text,
  Portal,
} from "@chakra-ui/react";
import {
  FiChevronDown,
  FiChevronRight,
  FiEdit2,
  FiMoreHorizontal,
  FiPlus,
  FiTrash,
  FiMove,
  FiPackage,
} from "react-icons/fi";
import SidebarWithHeader from "./components/shared/SideBar.jsx";
import PageHeader from "./components/shared/PageHeader.jsx";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "./services/client.js";
import {
  errorNotification,
  successNotification,
} from "./services/notification.js";
import {
  flattenCategoryTree,
  getCategoryDescendantIds,
  getCategoryPathLabel,
} from "./utils/categoryTree.js";

const measures = {
  weightKg: "Peso (kg)",
  widthCm: "Largura (cm)",
  heightCm: "Altura (cm)",
  lengthCm: "Comprimento (cm)",
};

export default function Categories() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [collapsed, setCollapsed] = useState(new Set());
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const [search, setSearch] = useState("");

  async function load() {
    setLoading(true);
    try {
      setList((await getCategories()).data);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  const rows = flattenCategoryTree(list);
  const treePositions = new Map();
  const lastChild = new Map();
  rows.forEach(({ category }) => {
    lastChild.set(String(category.parentId ?? "root"), String(category.id));
  });
  const categoriesById = new Map(list.map((category) => [String(category.id), category]));
  rows.forEach(({ category, depth }) => {
    const branches = [];
    let current = category;
    for (let level = depth; level > 0 && current; level -= 1) {
      branches.unshift(
        lastChild.get(String(current.parentId ?? "root")) === String(current.id),
      );
      current = categoriesById.get(String(current.parentId));
    }
    treePositions.set(String(category.id), branches);
  });
  const query = search.trim().toLocaleLowerCase("pt-BR");
  const hidden = new Set();
  const visible = rows.filter(({ category: c }) => {
    if (query)
      return getCategoryPathLabel(c, list)
        .toLocaleLowerCase("pt-BR")
        .includes(query);
    if (hidden.has(c.parentId) || collapsed.has(c.parentId)) {
      hidden.add(c.id);
      return false;
    }
    return true;
  });
  const toggle = (id, expand = false) =>
    setCollapsed((old) => {
      const next = new Set(old);
      if (expand || next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  function begin(mode, category = {}) {
    setSearch("");
    setDraft({ ...category, mode });
    if (category.parentId) toggle(category.parentId, true);
  }
  const allowed = (item, target) =>
    item &&
    item.id !== target &&
    !getCategoryDescendantIds(item.id, list).has(String(target));
  async function save(item) {
    if (busy) return;
    setBusy(true);
    try {
      if (item.mode === "delete") {
        await deleteCategory(item.id);
      } else {
        const payload = {
          name: item.name.trim(),
          parentId: Number(item.parentId) || (item.id ? 0 : null),
          ...Object.fromEntries(
            Object.keys(measures).map((key) => [
              key,
              item[key] === "" || item[key] == null ? null : Number(item[key]),
            ]),
          ),
        };
        if (item.id) await updateCategory(item.id, payload);
        else await createCategory(payload);
        if (item.parentId) toggle(Number(item.parentId), true);
      }
      setDraft(null);
      setSearch("");
      successNotification(
        item.mode === "delete" ? "Categoria excluída" : "Categoria salva",
      );
      await load();
    } catch (e) {
      errorNotification(
        "Não foi possível salvar",
        e.response?.data?.message || "Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }
  function dropProps(target) {
    if (!allowed(drag, target) || (drag.parentId || 0) === target) return {};
    return {
      onDragOver: (e) => {
        e.preventDefault();
        setOver(target);
      },
      onDrop: (e) => {
        e.preventDefault();
        setOver(null);
        setDrag(null);
        void save({ ...drag, parentId: target });
      },
      bg: over === target ? "green.50" : undefined,
    };
  }
  const editor = draft && (
    <Box
      as="form"
      bg="gray.50"
      borderRadius="lg"
      p={3}
      onSubmit={(e) => {
        e.preventDefault();
        void save(draft);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !busy) setDraft(null);
      }}
    >
      {draft.mode === "delete" ? (
        <Text>Excluir “{draft.name}”?</Text>
      ) : draft.mode === "move" ? (
        <FormLabel>
          Mover “{draft.name}” para
          <Select
            mt={2}
            autoFocus
            bg="white"
            value={draft.parentId || ""}
            onChange={(e) => setDraft({ ...draft, parentId: e.target.value })}
          >
            <option value="">Nível principal</option>
            {rows
              .filter(({ category: c }) => allowed(draft, c.id))
              .map(({ category: c }) => (
                <option key={c.id} value={c.id}>
                  {getCategoryPathLabel(c, list)}
                </option>
              ))}
          </Select>
        </FormLabel>
      ) : draft.mode === "package" ? (
        <>
          <Text fontWeight="semibold" mb={3}>
            Pacote padrão · {draft.name}
          </Text>
          <SimpleGrid columns={{ base: 2, md: 4 }} gap={3}>
            {Object.entries(measures).map(([key, label]) => (
              <FormLabel key={key} m={0} fontSize="sm">
                {label}
                <Input
                  mt={1}
                  type="number"
                  min="0"
                  step="any"
                  bg="white"
                  value={draft[key] ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, [key]: e.target.value })
                  }
                />
              </FormLabel>
            ))}
          </SimpleGrid>
        </>
      ) : (
        <Input
          autoFocus
          required
          bg="white"
          aria-label="Nome da categoria"
          placeholder={
            draft.parentId ? "Nome da subcategoria" : "Nome da categoria"
          }
          value={draft.name || ""}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
      )}
      <Flex mt={3} gap={2} justify="flex-end">
        <Button
          type="button"
          variant="ghost"
          isDisabled={busy}
          onClick={() => setDraft(null)}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          colorScheme={draft.mode === "delete" ? "red" : "brand"}
          isLoading={busy}
          isDisabled={draft.mode !== "delete" && !draft.name?.trim()}
        >
          {{ delete: "Excluir", move: "Mover", add: "Criar" }[draft.mode] ||
            "Salvar"}
        </Button>
      </Flex>
    </Box>
  );
  return (
    <SidebarWithHeader>
      <Box maxW="7xl" mx="auto" px={{ base: 0, md: 6 }} py={{ base: 3, md: 8 }}>
        <PageHeader title="Categorias">
          <Button
            leftIcon={<FiPlus />}
            colorScheme="brand"
            isDisabled={!!draft || busy || failed || loading}
            onClick={() => begin("add")}
          >
            Nova categoria
          </Button>
        </PageHeader>
        {list.length > 6 && (
          <Input
            type="search"
            bg="white"
            mb={3}
            placeholder="Buscar categoria"
            aria-label="Buscar categoria"
            value={search}
            isDisabled={!!draft}
            onChange={(e) => setSearch(e.target.value)}
          />
        )}
        <Box
          borderWidth="1px"
          borderRadius="xl"
          bg="white"
          p={{ base: 2, md: 4 }}
        >
          {loading ? (
            <Spinner />
          ) : failed ? (
            <Button onClick={load}>Tentar novamente</Button>
          ) : (
            <>
              {drag && (
                <Box
                  {...dropProps(0)}
                  p={3}
                  borderWidth={1}
                  borderStyle="dashed"
                >
                  Nível principal
                </Box>
              )}
              {draft?.mode === "add" && !draft.parentId && editor}
              {!visible.length && !draft && (
                <Text p={5} color="gray.500">
                  {query ? "Nenhum resultado" : "Nenhuma categoria"}
                </Text>
              )}
              {visible.map(({ category: c, depth }) => {
                const hasChildren = list.some(
                  (child) => String(child.parentId) === String(c.id),
                );
                const expanded = query || !collapsed.has(c.id);
                const active =
                  draft?.id === c.id ||
                  (draft?.mode === "add" && draft.parentId === c.id);
                return (
                  <Fragment key={c.id}>
                    <Box borderBottomWidth="1px" borderColor="gray.100">
                      <Flex
                        align="center"
                        py={2}
                        draggable={!draft && !busy}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", String(c.id));
                          setDrag(c);
                        }}
                        onDragEnd={() => {
                          setDrag(null);
                          setOver(null);
                        }}
                        {...dropProps(c.id)}
                      >
                        {depth > 0 && (
                          <Box
                            aria-hidden="true"
                            flexShrink={0}
                            alignSelf="stretch"
                            my={-2}
                            display="flex"
                            w={{
                              base: `min(${depth}rem, 38%)`,
                              md: `min(${depth * 1.5}rem, 42%)`,
                            }}
                          >
                            {treePositions.get(String(c.id))?.map((isLast, index, branches) => {
                              const isCurrent = index === branches.length - 1;
                              return (
                                <Box key={index} position="relative" flex="1" minW={0}>
                                  {(isCurrent || !isLast) && (
                                    <Box
                                      position="absolute"
                                      left="50%"
                                      top={0}
                                      bottom={isCurrent && isLast ? "50%" : 0}
                                      borderLeftWidth="1px"
                                      borderColor="gray.300"
                                    />
                                  )}
                                  {isCurrent && (
                                    <Box
                                      position="absolute"
                                      left="50%"
                                      right={0}
                                      top="50%"
                                      borderTopWidth="1px"
                                      borderColor="gray.300"
                                    />
                                  )}
                                </Box>
                              );
                            })}
                          </Box>
                        )}
                        {hasChildren ? (
                          <IconButton
                            variant="ghost"
                            size="sm"
                            flexShrink={0}
                            aria-label={
                              (expanded ? "Recolher " : "Expandir ") + c.name
                            }
                            aria-expanded={!!expanded}
                            isDisabled={!!draft || !!query}
                            icon={
                              expanded ? <FiChevronDown /> : <FiChevronRight />
                            }
                            onClick={() => toggle(c.id)}
                          />
                        ) : (
                          <Box w={8} flexShrink={0} aria-hidden="true" />
                        )}
                        <Text
                          flex={1}
                          minW={0}
                          overflowWrap="anywhere"
                          fontWeight={depth ? "normal" : "semibold"}
                        >
                          {c.name}
                        </Text>
                        <IconButton
                          variant="ghost"
                          flexShrink={0}
                          colorScheme="brand"
                          aria-label={"Adicionar em " + c.name}
                          isDisabled={!!draft || busy}
                          icon={<FiPlus />}
                          onClick={() => begin("add", { parentId: c.id })}
                        />
                        <Menu>
                          <MenuButton
                            as={IconButton}
                            variant="ghost"
                            flexShrink={0}
                            aria-label={"Opções de " + c.name}
                            icon={<FiMoreHorizontal />}
                            isDisabled={!!draft || busy}
                          />
                          <Portal>
                            <MenuList>
                              <MenuItem
                                icon={<FiEdit2 />}
                                onClick={() => begin("edit", c)}
                              >
                                Renomear
                              </MenuItem>
                              <MenuItem
                                icon={<FiMove />}
                                onClick={() => begin("move", c)}
                              >
                                Mover
                              </MenuItem>
                              <MenuItem
                                icon={<FiPackage />}
                                onClick={() => begin("package", c)}
                              >
                                Pacote padrão
                              </MenuItem>
                              <MenuItem
                                color="red.600"
                                icon={<FiTrash />}
                                onClick={() => begin("delete", c)}
                              >
                                Excluir
                              </MenuItem>
                            </MenuList>
                          </Portal>
                        </Menu>
                      </Flex>
                      {active && (
                        <Box
                          ml={{
                            base: `min(${depth}rem, 38%)`,
                            md: `min(${depth * 1.5}rem, 42%)`,
                          }}
                          mb={2}
                        >
                          {editor}
                        </Box>
                      )}
                    </Box>
                  </Fragment>
                );
              })}
            </>
          )}
        </Box>
      </Box>
    </SidebarWithHeader>
  );
}
