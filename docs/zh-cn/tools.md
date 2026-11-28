# 工具参考

12 个 MCP 工具与 REST、CLI 共用业务函数。远程访问需要邀请凭证。凭证决定资源归属，工具参数不能指定其他用户身份。

## 搜索与商品事实

`search_products` 按关键词和硬筛选查询销售规格。`search_products_batch` 执行 1 至 10 个独立查询。`get_product` 读取已知商品与全部规格。价格单位是整数新币分。未知成分保持未知。

## 购物车

`create_cart` 创建独立购物车，返回服务器生成的 ID。重复调用会创建另一个购物车。`get_cart` 读取当前版本、商品小计与关联草稿。`set_cart_item` 设置 0 至 99 个销售包装，0 删除该行。`quote_cart` 读取当前可支付总价。

发生 `cart_changed` 时重新读取。购物车小计不包含已报价的配送与税费，不要当作可支付总额。

## 结账与修改

`create_checkout` 使用当前购物车版本、报价总额和动作键创建草稿并锁定购物车。原参数与原键重试返回相同结果。相同键不同参数返回 `idempotency_conflict`。已锁购物车的新键返回 `cart_locked`。

`get_checkout` 读取资料版本与下一步。`set_checkout_details` 替换完整资料，需要当前 `details_version`。修改会撤销批准。结账草稿在 24 小时后过期。付款开始后冻结修改。

联系资料包含姓名、邮箱与电话。新加坡配送包含地址、六位邮编，以及单元号或 `no_unit_number: true`。缺少信息应向买家询问。

## 支付

`prepare_payment` 需要独立买家批准、当前资料版本、确切金额与稳定动作键。它创建或恢复待付款的 Stripe Sandbox 订单。`get_order` 读取订单状态。只有签名已验证的 Webhook 可以确认 `PAID`。

## 结构与错误

成功结果为 `{ok:true,...}`。失败结果为 `{ok:false,error:{code,message,guidance}}`。MCP 业务失败带 `isError:true`。

参数校验、权限校验和业务校验在服务器执行。查看下方工具链接的字段、默认值、完整输入输出 Schema 与三个接口示例。示例资源 ID 只是格式示例，应替换为实际返回值。
