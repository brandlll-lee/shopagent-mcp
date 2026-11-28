# 商品数据

数据来自 [Open Beauty Facts](https://world.openbeautyfacts.org/)。数据库及改编数据遵循 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1.0/)。单条来源内容遵循 [Database Contents License](https://opendatacommons.org/licenses/dbcl/1.0/)。网站不分发商品图片。

## 已发布的数据

当前包含 100 个真实商品与 100 个可购买规格。`data/extraction-source.json` 保存公开原始记录。`data/catalog-release.json` 保存审核决定、哈希与审核方式。`data/offers.json` 保存早期模拟报价。

新增规格的模拟价格是 SGD 150.00，库存 10 个销售包装，配送 2 至 4 个工作日。旧规格保留原报价。它们不是商家真实报价。

## 包装与购买数量

`size` 是包装内单件的大小。`pack_quantity` 是件数。`total_quantity` 是后端计算的总量。例如两包各 50 片：单件 50 片，件数 2，总量 100 片。购物车 `quantity: 3` 表示购买三套这样的销售包装。

未知规格保持 null。成分文字保留来源原文。来源声明不证明疗效或安全性。来源商品页面不是付款链接。

## 导入

```sh
pnpm db:setup
```

该命令重建本地商品目录并加载已审核版本。若要更新事实并保留报价与订单快照，运行 `pnpm catalog:release`。两者都不调用模型。

[提取和审核流程](./product-extraction.md)说明如何生成新版本。此次发布使用 AI 辅助审核，并非独立真人金标准。
