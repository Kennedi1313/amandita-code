export const normalizeStatus = (status) =>
  String(status || "PENDENTE").toUpperCase();

export const getOrderAction = (sale) => {
  const status = sale?.status;
  const normalizedStatus = normalizeStatus(status);

  if (normalizedStatus === "PENDENTE") {
    return {
      title: "Aguardando pagamento",
      description:
        "O pedido entra em preparo depois da confirmação do pagamento.",
      nextStatus: null,
      buttonLabel: null,
      colorScheme: "yellow",
    };
  }

  if (normalizedStatus === "APROVADO") {
    return {
      title: "Separar pedido",
      description: "Confira os itens e deixe tudo pronto.",
      nextStatus: "PREPARANDO",
      buttonLabel: "Marcar em separação",
      colorScheme: "blue",
    };
  }

  if (normalizedStatus === "PREPARANDO") {
    const method = fulfillment(sale);
    return {
      title: method.task,
      description: method.instructions,
      nextStatus: "ENVIADO",
      buttonLabel: method.label,
      colorScheme: "orange",
    };
  }

  if (normalizedStatus === "ENVIADO") {
    return {
      title: "Aguardando confirmação do comprador",
      description:
        "Só o comprador confirma o recebimento. Quem tem conta usa Minhas compras. Quem comprou sem cadastro usa o link privado do pedido.",
      nextStatus: null,
      buttonLabel: null,
      colorScheme: "orange",
    };
  }

  if (normalizedStatus === "ENTREGUE") {
    return {
      title: "Pedido concluído",
      description: "Nada pendente.",
      nextStatus: null,
      buttonLabel: null,
      colorScheme: "purple",
    };
  }

  return {
    title: "Pedido sem continuidade",
    description: "Esse pedido foi cancelado ou recusado.",
    nextStatus: null,
    buttonLabel: null,
    colorScheme: "red",
  };
};

export function fulfillment(sale) {
  const method = sale?.shippingMethod;
  if (method === "pickup" || (!method && !sale?.shipment)) {
    return {
      name: "Retirada",
      label: "Pronto para retirada",
      task: "Separar para retirada",
      instructions:
        "Quando o pedido estiver pronto, atualize o status e avise o cliente onde e quando retirar.",
      tracking: false,
    };
  }
  if (method === "local_delivery") {
    return {
      name: "Entrega local",
      label: "Saiu para entrega",
      task: "Despachar para entrega local",
      instructions: "Atualize o status quando o entregador sair com o pedido.",
      tracking: false,
    };
  }
  return {
    name: method?.startsWith("melhor_envio:")
      ? "Melhor Envio"
      : "Transportadora",
    label: "Enviado",
    task: "Enviar pela transportadora",
    instructions:
      "Atualize o status após entregar o pacote à transportadora. Gerar a etiqueta é só a primeira etapa.",
    tracking: true,
  };
}

export function transitionCopy(sale) {
  const method = fulfillment(sale);
  return {
    PREPARANDO: {
      title: "Iniciar separação do pedido?",
      description:
        "O pagamento está confirmado. Confira os itens e prepare o pedido.",
    },
    ENVIADO: {
      title: `Marcar como “${method.label}”?`,
      description: method.instructions,
    },
  };
}
