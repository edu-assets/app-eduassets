import { getIdioma } from '../state/i18nStore.js';

type IdiomaDocumentacao = 'pt' | 'en';

export interface DocRegistryItem {
    id: string;
    title: string;
    icon: string;
    file: string;
    category: 'geral' | 'tecnico';
    version: string;
    updatedAt: string;
}

/**
 * Fonte única de verdade sobre quais documentos aparecem no modal. O Markdown
 * canônico fica em docs-eduassets/public/docs; public/docs no app é fallback local
 * até a origem remota ser validada. Cards, sidebar, busca, TOC e metadados usam o catálogo.
 */
interface DocumentoRegistrado extends Omit<DocRegistryItem, 'title' | 'file'> {
    title: Record<IdiomaDocumentacao, string>;
    file: Record<IdiomaDocumentacao, string>;
}

const DOCS_REGISTRY: DocumentoRegistrado[] = [
    {
        id: 'manual-usuario',
        title: { pt: 'Manual do usuário', en: 'User manual' },
        icon: 'auto_stories',
        file: { pt: '/docs/MANUAL_USUARIO.md', en: '/docs/USER_MANUAL.md' },
        category: 'geral',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    },
    {
        id: 'documentation',
        title: { pt: 'Documentação oficial', en: 'Official documentation' },
        icon: 'menu_book',
        file: { pt: '/docs/DOCUMENTACAO.md', en: '/docs/DOCUMENTATION.md' },
        category: 'tecnico',
        version: '2.1.0',
        updatedAt: '2026-12-23'
    },
    {
        id: 'readme',
        title: { pt: 'README', en: 'README' },
        icon: 'article',
        file: { pt: '/docs/LEIAME.md', en: '/docs/README.md' },
        category: 'tecnico',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    },
    {
        id: 'architecture',
        title: { pt: 'Arquitetura', en: 'Architecture' },
        icon: 'account_tree',
        file: { pt: '/docs/ARQUITETURA.md', en: '/docs/ARCHITECTURE.md' },
        category: 'tecnico',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    },
    {
        id: 'hosting',
        title: { pt: 'Hospedagem', en: 'Hosting' },
        icon: 'cloud',
        file: { pt: '/docs/Hospedagem.md', en: '/docs/Hosting.md' },
        category: 'tecnico',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    },
    {
        id: 'database-model',
        title: { pt: 'Modelo de dados', en: 'Data model' },
        icon: 'schema',
        file: { pt: '/docs/MODELO_DE_DADOS.md', en: '/docs/DATA_MODEL.md' },
        category: 'tecnico',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    },
    {
        id: 'roadmap',
        title: { pt: 'Próximas versões', en: 'Roadmap' },
        icon: 'route',
        file: { pt: '/docs/ROADMAP.md', en: '/docs/ROADMAP_EN.md' },
        category: 'geral',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    },
    {
        id: 'changelog',
        title: { pt: 'Novidades da versão', en: 'Release notes' },
        icon: 'history',
        file: { pt: '/docs/CHANGELOG.md', en: '/docs/CHANGELOG_EN.md' },
        category: 'geral',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    },
    {
        id: 'evolution',
        title: { pt: 'Do JavaScript ao React', en: 'From JavaScript to React' },
        icon: 'swap_horiz',
        file: { pt: '/docs/EVOLUCAO.md', en: '/docs/EVOLUTION.md' },
        category: 'tecnico',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    },
    {
        id: 'api-reference',
        title: { pt: 'Referência da API', en: 'API reference' },
        icon: 'api',
        file: { pt: '/docs/REFERENCIA_API.md', en: '/docs/API_REFERENCE.md' },
        category: 'tecnico',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    },
    {
        id: 'development',
        title: { pt: 'Desenvolvimento', en: 'Development' },
        icon: 'code',
        file: { pt: '/docs/DESENVOLVIMENTO.md', en: '/docs/DEVELOPMENT.md' },
        category: 'tecnico',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    },
    {
        id: 'deployment',
        title: { pt: 'Guia de implantação', en: 'Deployment guide' },
        icon: 'rocket_launch',
        file: { pt: '/docs/GUIA_IMPLANTACAO.md', en: '/docs/DEPLOYMENT.md' },
        category: 'tecnico',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    },
    {
        id: 'operations-recovery',
        title: { pt: 'Operação e recuperação', en: 'Operations and recovery' },
        icon: 'health_and_safety',
        file: { pt: '/docs/OPERACAO_E_RECUPERACAO.md', en: '/docs/OPERATIONS_AND_RECOVERY.md' },
        category: 'tecnico',
        version: '2.0.0',
        updatedAt: '2026-12-22'
    }
];

export function getDocMeta(id: string, idioma: IdiomaDocumentacao = getIdioma()): DocRegistryItem | undefined {
    const doc = DOCS_REGISTRY.find((item) => item.id === id);
    return doc && { ...doc, title: doc.title[idioma], file: doc.file[idioma] };
}

export function getDocsRegistry(idioma: IdiomaDocumentacao = getIdioma()): DocRegistryItem[] {
    return DOCS_REGISTRY.map((doc) => ({ ...doc, title: doc.title[idioma], file: doc.file[idioma] }));
}
