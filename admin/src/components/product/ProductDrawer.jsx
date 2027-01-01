import { createContext, useContext, useState } from "react";
import { createPortal } from "react-dom";
import {
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
} from "@chakra-ui/react";

const FooterContext = createContext(null);

export function ProductDrawerActions({ children }) {
  const footer = useContext(FooterContext);
  return footer ? createPortal(children, footer) : null;
}

export default function ProductDrawer({
  title,
  isOpen,
  onClose,
  children,
  nested = false,
}) {
  const [footer, setFooter] = useState(null);
  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      placement="right"
      size="xl"
      returnFocusOnClose={!nested}
    >
      <DrawerOverlay />
      <DrawerContent>
        <DrawerCloseButton />
        <DrawerHeader>{title}</DrawerHeader>
        <FooterContext.Provider value={footer}>
          <DrawerBody>{children}</DrawerBody>
          <DrawerFooter
            ref={setFooter}
            gap={3} bg="white" flexShrink={0} borderTopWidth="1px"
            sx={{ "& > button": { width: "100%", flex: "1 1 0", minWidth: 0 } }}
            _empty={{ display: "none" }}
          />
        </FooterContext.Provider>
      </DrawerContent>
    </Drawer>
  );
}
