import assert from "node:assert/strict";
import test from "node:test";
import {
  fulfillment,
  getOrderAction,
  transitionCopy,
} from "../src/services/orderActions.js";

for (const [shippingMethod, label, tracking] of [
  ["pickup", "Pronto para retirada", false],
  ["local_delivery", "Saiu para entrega", false],
  ["melhor_envio:3", "Enviado", true],
]) {
  test(`merchant flow for ${shippingMethod} stops before receipt`, () => {
    const sale = { shippingMethod };
    assert.equal(fulfillment(sale).tracking, tracking);
    assert.match(transitionCopy(sale).ENVIADO.title, new RegExp(label));
    assert.equal(transitionCopy(sale).ENTREGUE, undefined);
    const action = (status) => getOrderAction({ ...sale, status });
    assert.equal(action("APROVADO").nextStatus, "PREPARANDO");
    assert.equal(action("PREPARANDO").buttonLabel, label);
    assert.equal(action("PREPARANDO").nextStatus, "ENVIADO");
    assert.match(action("ENVIADO").title, /comprador/);
    for (const status of [
      "PENDENTE",
      "ENVIADO",
      "ENTREGUE",
      "CANCELADO",
      "RECUSADO",
    ]) {
      assert.equal(action(status).nextStatus, null);
    }
  });
}
