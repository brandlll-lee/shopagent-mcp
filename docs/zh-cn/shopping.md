# 完成测试购买

购买流程使用独立购物车、版本校验和买家确认。金额以整数新币分计算。

## 找到商品

调用 `search_products`。读取来源、包装、价格、库存与配送。用 `get_product` 补充已知商品详情。缺少成分记录不代表不含该成分。

## 创建购物车

调用 `create_cart`。保存服务器返回的 `cart_id`。用 `set_cart_item` 设置绝对购买数量与当前 `version`。数量 0 删除该行。不同购买需要不同购物车。

`get_cart` 返回商品小计。调用 `quote_cart` 取得当前可支付总价。价格由后端读取和计算。

## 创建结账单

调用 `create_checkout`，传入当前购物车版本、报价总额 `expected_total` 和本次动作的 `idempotency_key`。可以同时传完整联系与配送信息。

服务器创建结账单并锁定购物车。响应丢失时，使用相同动作键和完全相同的参数重试。服务器返回同一结账单。更换键不能绕过锁。`create_cart` 不具有此重试保证。

## 补齐资料

调用 `get_checkout`。按 `next_action` 补充资料。`set_checkout_details` 需要当前 `details_version` 和完整资料。新加坡邮编须为六位。楼层单元号与 `no_unit_number: true` 二选一。

修改资料会撤销旧批准。修改未支付购物车会使旧草稿失效。读取新状态后重新报价。

## 确认与支付

维护者签发私密审核链接，买家通过浏览器确认当前资料与金额。MCP 不能代替买家批准。

调用 `prepare_payment`，传入结账单 ID、资料版本、当前总额与稳定动作键。它返回未付款的 Stripe Sandbox 链接。

买家完成测试付款后，服务器校验 Stripe Webhook 签名、金额与订单关联。调用 `get_order`。只有 `PAID` 表示已验证测试付款。没有真实发货或库存预留。

## 遇到冲突

`cart_changed` 或 `details_changed` 需要重新读取。不要猜版本号。超时不代表失败。优先查询现有资源，或原样重试幂等操作。详见[工具参考](./tools.md)。
