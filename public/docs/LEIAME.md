# Documentação do frontend eduAssets

[English](README.md) · [Repositório de documentação](https://github.com/edu-assets/docs-eduassets) · [Código-fonte do frontend](https://github.com/edu-assets/app-eduassets)

Reuni aqui os guias em português do eduAssets. Mantenho o código do frontend em `edu-assets/app-eduassets`, a API em `edu-assets/api-eduassets` e a documentação bilíngue canônica em `edu-assets/docs-eduassets`.

## Guias

- [Documentação oficial](DOCUMENTACAO.md): como o sistema funciona por dentro e como foi desenvolvido, também em [PDF](https://docs.eduassets.tech/docs/eduAssets_documentacao_pt.pdf)
- [Manual do usuário](MANUAL_USUARIO.md)
- [Arquitetura](ARQUITETURA.md)
- [Modelo de dados](MODELO_DE_DADOS.md)
- [Referência da API](REFERENCIA_API.md)
- [Desenvolvimento](DESENVOLVIMENTO.md)
- [Implantação](GUIA_IMPLANTACAO.md) · [Hospedagem e operação](Hospedagem.md)
- [Operação e recuperação](OPERACAO_E_RECUPERACAO.md)
- [Histórico de alterações](CHANGELOG.md) · [Roadmap](ROADMAP.md)
- [Do JavaScript ao React](EVOLUCAO.md)

O painel Sobre mantém o catálogo, a busca, o índice e o renderizador Markdown no repositório do frontend. O app carrega o Markdown do modal por `raw.githubusercontent.com`, usando um commit imutável fixado em `src/core/docs/docsService.ts`; ele não usa `VITE_DOCS_BASE_URL`. Se a requisição fixada falhar ou retornar resposta sem sucesso, o app usa o fallback de mesma origem incluído no frontend. O site público dos guias continua disponível em https://docs.eduassets.tech.
