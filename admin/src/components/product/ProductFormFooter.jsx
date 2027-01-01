import { Flex, Button, Text } from "@chakra-ui/react";
import { FiExternalLink, FiSave } from "react-icons/fi";
import { useEffect, useState } from "react";
import { getStoreInfo, getStorefrontUrl } from "../../services/client.js";
import { ProductDrawerActions } from "./ProductDrawer.jsx";

export default function ProductFormFooter({ productId, dirty, busy, disabled, creating }) {
  const [storeUrl,setStoreUrl]=useState("");
  useEffect(()=>{
    if(!productId)return;
    let active=true;
    getStoreInfo().then(({data})=>{if(active)setStoreUrl(getStorefrontUrl(data?.domain))}).catch(()=>{});
    return ()=>{active=false};
  },[productId]);
  return <ProductDrawerActions>
    <Flex w="full" gap={3} align="center" wrap="wrap">
      {!creating && <Text fontSize="sm" color="gray.600" flex="1">{dirty?"Alterações pendentes":"Sem alterações"}</Text>}
      {storeUrl && <Button as="a" href={storeUrl+"/details/"+productId} target="_blank" rel="noopener noreferrer" variant="outline" leftIcon={<FiExternalLink/>}>Ver na loja</Button>}
      <Button type="submit" form={creating?"create-product-form":"update-product-form"} colorScheme="brand"
        leftIcon={<FiSave/>} flex={creating?"1":undefined} isLoading={busy} isDisabled={disabled || (!creating && !dirty)}>
        {creating?"Cadastrar produto":"Salvar alterações"}
      </Button>
    </Flex>
  </ProductDrawerActions>;
}
