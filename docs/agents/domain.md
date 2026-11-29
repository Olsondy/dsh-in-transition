# Domain Docs

## 开工前读取

- 仓库根目录 [CONTEXT.md](../../CONTEXT.md)：领域术语。
- [任务阅读地图](reading-map.md)：按主题读取必要文档和 ADR。
- `docs/decisions/` 中与改动有关的 ADR；检查状态，不把 `proposed` 当作已获批准。

## 单一上下文

```text
/
├── CONTEXT.md
├── PRODUCT.md
└── docs/
    ├── agents/
    ├── decisions/
    └── prototypes/
```

按用户指定的 contexta-server 文档规则，将技能模板中的 `GLOSSARY.md` 对应到本仓库 `CONTEXT.md`，将 `docs/adr/` 对应到 `docs/decisions/`。不要创建平行副本，也不引入多上下文地图。

缺失的领域文件不是自动创建目录的理由；只有出现真实术语或决策内容时才扩充。代码、ADR、产品说明冲突时，指出冲突，不能静默扩大范围或把规划当实现。

## 术语与决策维护

工单、代码说明及新文档使用 `CONTEXT.md` 的术语。术语表只放业务含义，技术选择写入 ADR。

ADR 用四位连续编号和英文 slug，必须交代背景、取舍、影响及必要的未决事项。历史决策保留；取代时明确关联。ADR 不维护逐项开发进度，审核与实现状态分开描述。
