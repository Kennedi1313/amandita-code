import { useRef, useState } from "react";
import {
  Box, Button, Popover, PopoverBody, PopoverContent, PopoverTrigger, Text,
} from "@chakra-ui/react";
import { FiPlus } from "react-icons/fi";
import PickerSearch, { pickerRowHeight } from "./PickerSearch.jsx";

export const optionSuggestions = {
  Cor: ["Preto", "Branco", "Azul", "Verde", "Rosa", "Vermelho"],
  Tamanho: ["PP", "P", "M", "G", "GG", "XG", "XXG"],
  Sabor: ["Chocolate", "Morango", "Baunilha"],
  Material: ["Prata", "Ouro", "Aço inox", "Latão"],
  "Teor do metal": ["925", "750", "585"],
  Banho: ["Dourado", "Prateado", "Rosé", "Ródio"],
  Pedra: ["Zircônia", "Ametista", "Quartzo", "Sem pedra"],
  Aro: Array.from({ length: 23 }, (_, i) => String(i + 8)),
  Acabamento: ["Polido", "Fosco", "Escovado", "Texturizado"],
  Comprimento: ["35 cm", "40 cm", "45 cm", "50 cm", "60 cm"],
  Modelo: [],
};

export const sizeSuggestions = {
  Roupas: ["PP", "P", "M", "G", "GG", "XG", "XXG"],
  Calçados: Array.from({ length: 26 }, (_, index) => String(index + 24)),
  Anéis: Array.from({ length: 26 }, (_, index) => String(index + 8)),
  Pulseiras: ["14 cm", "15 cm", "16 cm", "17 cm", "18 cm", "19 cm", "20 cm", "21 cm", "22 cm"],
  Colares: ["35 cm", "40 cm", "45 cm", "50 cm", "55 cm", "60 cm", "70 cm"],
};

const sections = [
  { label: "Geral", names: ["Cor", "Tamanho", "Material", "Modelo"] },
  {
    label: "Joias e acessórios",
    names: [
      "Teor do metal",
      "Banho",
      "Pedra",
      "Aro",
      "Acabamento",
      "Comprimento",
    ],
  },
  { label: "Alimentos", names: ["Sabor"] },
];

const normalize = (value) =>
  value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");

export default function VariationOptionSelect({ selectedNames = [], onSelect }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchRef = useRef(null);
  const selected = new Set(selectedNames.map(normalize));
  const search = normalize(query);
  const groups = sections.map((section) => ({
    ...section,
    names: section.names.filter((name) =>
      !selected.has(normalize(name)) &&
      (!search || normalize(name + " " + section.label).includes(search)),
    ),
  })).filter((section) => section.names.length);
  const canCreate = search && !selected.has(search) &&
    !sections.some((section) => section.names.some((name) => normalize(name) === search));

  function choose(name, custom = false) {
    onSelect(custom ? "Outra opção" : name, custom ? name : "");
    setOpen(false);
    setQuery("");
  }

  return (
    <Popover
      isOpen={open}
      onOpen={() => setOpen(true)}
      onClose={() => { setOpen(false); setQuery(""); }}
      initialFocusRef={searchRef}
      matchWidth
      placement="bottom-start"
      isLazy
    >
      <PopoverTrigger>
        <Button
          type="button"
          variant="link"
          size="sm"
          colorScheme="brand"
          leftIcon={<FiPlus />}
          w="full"
          justifyContent="flex-start"
          minH={9}
        >
          {selectedNames.length ? "Adicionar outra opção" : "Adicionar opção"}
        </Button>
      </PopoverTrigger>
      <PopoverContent w="full" maxW="none" borderRadius="lg" boxShadow="lg">
        <PopoverBody p={2}>
          <PickerSearch
              inputRef={searchRef}
              label="Buscar opção"
              placeholder="Buscar ou digitar nova opção"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                event.stopPropagation();
                const exact = groups.flatMap((group) => group.names).find((name) => normalize(name) === search);
                if (exact) choose(exact);
                else if (canCreate) choose(query.trim(), true);
              }}
            />
          <Box maxH="280px" overflowY="auto" mt={2}>
            {groups.map((group) => (
              <Box key={group.label} mb={2}>
                <Text px={2} py={1} fontSize="xs" fontWeight="semibold" color="muted">
                  {group.label}
                </Text>
                {group.names.map((name) => (
                  <Button key={name} type="button" size="sm" h={pickerRowHeight} fontWeight="normal" variant="ghost" colorScheme="gray"
                    w="full" justifyContent="flex-start" onClick={() => choose(name)}>
                    {name}
                  </Button>
                ))}
              </Box>
            ))}
            {canCreate && (
              <Button type="button" size="sm" h={pickerRowHeight} fontWeight="normal" variant="ghost" w="full" justifyContent="flex-start"
                leftIcon={<FiPlus />} onClick={() => choose(query.trim(), true)}>
                Criar “{query.trim()}”
              </Button>
            )}
            {!groups.length && !canCreate && (
              <Text p={2} fontSize="sm" color="muted">Nenhuma opção disponível.</Text>
            )}
          </Box>
        </PopoverBody>
      </PopoverContent>
    </Popover>
  );
}
