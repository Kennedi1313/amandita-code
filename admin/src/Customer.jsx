import { useEffect, useState } from "react";
import {
  Alert, AlertIcon, Box, Button, Drawer, DrawerBody, DrawerCloseButton,
  DrawerContent, DrawerHeader, DrawerOverlay, Flex, IconButton, Input, Menu, MenuButton,
  MenuItem, MenuList, Portal, Spinner, Table, TableContainer, Tbody, Td,
  Text, Th, Thead, Tr,
} from "@chakra-ui/react";
import { FiEye, FiMail, FiMoreHorizontal, FiPhone } from "react-icons/fi";
import { Link as RouterLink } from "react-router-dom";
import SidebarWithHeader from "./components/shared/SideBar.jsx";
import PageHeader from "./components/shared/PageHeader.jsx";
import { getCustomers } from "./services/client.js";
import { getCustomerSales, getGuestBuyers, getGuestSales } from "./services/product-client.js";

function CustomerDetails({ customer }) {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError("");
    const request = customer.guest
      ? getGuestSales(customer.email, page, controller.signal)
      : getCustomerSales(customer.id, page, controller.signal);
    request
      .then(setResult)
      .catch((err) => {
        if (!controller.signal.aborted) setError("Não foi possível carregar as compras.");
      });
    return () => controller.abort();
  }, [customer.id, customer.email, customer.guest, page]);

  const addresses = customer.addresses || [];
  return (
    <Box p={{ base: 3, md: 5 }} bg="gray.50">
      <Flex gap={6} direction="column">
        <Box flex="1" minW={0}>
          <Text fontWeight="semibold" mb={2}>Dados do cliente</Text>
          <Text fontSize="sm">E-mail: {customer.email || "Não informado"}</Text>
          <Text fontSize="sm">Telefone: {customer.phone || "Não informado"}</Text>
          <Text fontSize="sm">CPF: {customer.cpf || "Não informado"}</Text>
          <Text fontSize="sm" mt={2} fontWeight="medium">Endereços</Text>
          {addresses.length ? addresses.map((address, index) => (
            <Text key={address.id || index} fontSize="sm" color="gray.600">
              {[address.street, address.number, address.district, address.city, address.state, address.zip].filter(Boolean).join(", ")}
            </Text>
          )) : <Text fontSize="sm" color="gray.500">Nenhum endereço</Text>}
        </Box>
        <Box flex="1" minW={0}>
          <Text fontWeight="semibold" mb={2}>Compras na loja</Text>
          {error ? <Text color="red.600" fontSize="sm">{error}</Text> : !result ? <Spinner size="sm" /> :
            !result.content?.length ? <Text fontSize="sm" color="gray.500">Nenhuma compra vinculada</Text> : (
              <>
                {result.content.map((sale) => (
                  <Flex key={sale.id} justify="space-between" gap={2} py={2} borderBottom="1px solid" borderColor="gray.200" fontSize="sm">
                    <Button as={RouterLink} to={`/dashboard/sales?pedido=${sale.id}`}
                      size="xs" variant="link" colorScheme="brand">
                      Pedido #{sale.id}
                    </Button>
                    <Text color="gray.600">{new Date(sale.saleDate).toLocaleDateString("pt-BR")}</Text>
                    <Text>{sale.status}</Text>
                  </Flex>
                ))}
                {result.totalPages > 1 && (
                  <Flex justify="space-between" align="center" mt={2}>
                    <Button size="xs" isDisabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</Button>
                    <Text fontSize="xs">{page + 1} / {result.totalPages}</Text>
                    <Button size="xs" isDisabled={page + 1 >= result.totalPages} onClick={() => setPage(page + 1)}>Próxima</Button>
                  </Flex>
                )}
              </>
            )}
        </Box>
      </Flex>
    </Box>
  );
}

export default function Customer() {
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [guests, setGuests] = useState([]);
  const [guestPage, setGuestPage] = useState(0);
  const [guestLast, setGuestLast] = useState(true);
  const [guestLoading, setGuestLoading] = useState(false);
  const [guestError, setGuestError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getCustomers(), getGuestBuyers(0)])
      .then(([res, guestResult]) => {
        if (!active) return;
        setCustomers(res.data);
        setGuests(guestResult.content || []);
        setGuestLast(guestResult.last);
      })
      .catch(() => { if (active) setError("Falha ao carregar clientes."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const loadMoreGuests = async () => {
    setGuestLoading(true);
    setGuestError("");
    try {
      const result = await getGuestBuyers(guestPage + 1);
      setGuests((current) => [...current, ...(result.content || [])]);
      setGuestPage((current) => current + 1);
      setGuestLast(result.last);
    } catch {
      setGuestError("Não foi possível carregar mais convidados.");
    } finally {
      setGuestLoading(false);
    }
  };

  const filtered = [
    ...customers.map((customer) => ({ ...customer, rowKey: `customer-${customer.id}` })),
    ...guests.map((guest) => ({ ...guest, guest: true, rowKey: `guest-${guest.email}` })),
  ].filter((customer) =>
    [customer.name, customer.email, customer.phone].some((value) =>
      String(value || "").toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );

  return (
    <SidebarWithHeader>
      <Box maxW="7xl" mx="auto" px={{ base: 0, md: 6 }} py={{ base: 3, md: 8 }}>
        <PageHeader title="Clientes">
          <Input type="search" bg="white" maxW="sm" aria-label="Buscar clientes"
            placeholder="Nome, e-mail ou telefone" value={query}
            onChange={(event) => setQuery(event.target.value)} />
        </PageHeader>
        {error ? <Alert status="error"><AlertIcon />{error}</Alert> : loading ? <Spinner /> :
          !filtered.length ? <Box bg="white" p={8} borderRadius="lg" textAlign="center">
            <Text fontWeight="semibold">{query ? "Nenhum cliente encontrado" : "Nenhum cliente ainda"}</Text>
          </Box> : (
            <TableContainer bg="white" border="1px solid" borderColor="gray.200" borderRadius="lg">
              <Table size="sm" variant="simple">
                <Thead bg="gray.50">
                  <Tr><Th>Cliente</Th><Th display={{ base: "none", md: "table-cell" }}>Telefone</Th><Th w="52px" /></Tr>
                </Thead>
                <Tbody>
                  {filtered.map((customer) => {
                    return (
                        <Tr key={customer.rowKey} _hover={{ bg: "gray.50" }}>
                          <Td px={2} py={3}>
                            <Button variant="link" color="inherit" fontWeight="semibold"
                              whiteSpace="normal" textAlign="left" onClick={() => setSelected(customer)}>
                              {customer.name || "Sem nome"}
                            </Button>
                            {customer.guest && <Text fontSize="xs" color="purple.600">Convidado</Text>}
                            <Text fontSize="xs" color="gray.500" whiteSpace="normal">{customer.email || "Sem e-mail"}</Text>
                          </Td>
                          <Td display={{ base: "none", md: "table-cell" }}>{customer.phone || "—"}</Td>
                          <Td px={1}>
                            <Menu placement="bottom-end">
                              <MenuButton as={IconButton} size="sm" variant="ghost" icon={<FiMoreHorizontal />} aria-label="Ações do cliente" />
                              <Portal><MenuList>
                                <MenuItem icon={<FiEye />} onClick={() => setSelected(customer)}>Ver cliente</MenuItem>
                                {customer.email && <MenuItem icon={<FiMail />} as="a" href={`mailto:${customer.email}`}>Enviar e-mail</MenuItem>}
                                {customer.phone && <MenuItem icon={<FiPhone />} as="a" href={`tel:${customer.phone.replace(/\D/g, "")}`}>Ligar</MenuItem>}
                              </MenuList></Portal>
                            </Menu>
                          </Td>
                        </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </TableContainer>
          )}
        {!loading && !error && !guestLast && (
          <Box mt={3} textAlign="center">
            <Button size="sm" variant="outline" isLoading={guestLoading} onClick={loadMoreGuests}>
              Carregar mais convidados
            </Button>
            {guestError && <Text color="red.600" fontSize="sm">{guestError}</Text>}
          </Box>
        )}
        <Drawer isOpen={Boolean(selected)} placement="right" size="lg" onClose={() => setSelected(null)}>
          <DrawerOverlay />
          <DrawerContent>
            <DrawerCloseButton aria-label="Fechar cliente" />
            <DrawerHeader borderBottomWidth="1px" borderColor="gray.100">
              {selected?.name || "Cliente"}
            </DrawerHeader>
            <DrawerBody p={0}>
              {selected && <CustomerDetails key={selected.rowKey} customer={selected} />}
            </DrawerBody>
          </DrawerContent>
        </Drawer>
      </Box>
    </SidebarWithHeader>
  );
}
