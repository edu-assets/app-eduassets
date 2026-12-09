import { describe, expect, it } from 'vitest';
import { caminhoIconeEquipamento, caminhoIlustracao, renderIconeEquipamento, renderIlustracao } from '../shared/components/kitVisual.js';

describe('kit visual', () => {
    it('escolhe o ícone pela categoria, sem depender de acento ou maiúsculas', () => {
        expect(caminhoIconeEquipamento('Notebook')).toBe('/assets/kit/equipamentos/notebook.svg');
        expect(caminhoIconeEquipamento('Fone de ouvido')).toBe('/assets/kit/equipamentos/fone.svg');
        expect(caminhoIconeEquipamento('Fonte de carregamento')).toBe('/assets/kit/equipamentos/carregador.svg');
        expect(caminhoIconeEquipamento('Carregador USB')).toBe('/assets/kit/equipamentos/carregador.svg');
        expect(caminhoIconeEquipamento('CÂMERA DIGITAL')).toBe('/assets/kit/equipamentos/camera.svg');
        expect(caminhoIconeEquipamento('Webcam HD')).toBe('/assets/kit/equipamentos/webcam.svg');
        expect(caminhoIconeEquipamento('Extensão elétrica')).toBe('/assets/kit/equipamentos/extensao.svg');
        expect(caminhoIconeEquipamento('Caixa de som')).toBe('/assets/kit/equipamentos/caixa-de-som.svg');
    });

    it('categoria desconhecida ou vazia não ganha ícone', () => {
        expect(caminhoIconeEquipamento('Microscópio')).toBeNull();
        expect(caminhoIconeEquipamento('')).toBeNull();
        expect(caminhoIconeEquipamento(undefined)).toBeNull();
        expect(renderIconeEquipamento('Microscópio', 'x')).toBe('');
    });

    it('ilustrações e ícones são decorativos (alt vazio) e têm tamanho reservado', () => {
        expect(caminhoIlustracao('tudoDevolvido')).toBe('/assets/kit/ilustracoes/tudo-devolvido.svg');
        const ilustracao = renderIlustracao('erroConexao', true);
        expect(ilustracao).toContain('alt=""');
        expect(ilustracao).toContain('estado-ilustracao--sm');
        expect(ilustracao).toContain('width="240" height="180"');
        expect(renderIconeEquipamento('Tablet', 'estoque-icone')).toContain('class="estoque-icone"');
    });
});

describe('avatares do kit', () => {
    it('mesmo id, mesmo avatar; 8 variações em ciclo', async () => {
        const { caminhoAvatarUsuario } = await import('../shared/components/kitVisual.js');
        expect(caminhoAvatarUsuario(1)).toBe('/assets/kit/avatares/pessoa-02-violeta.svg');
        expect(caminhoAvatarUsuario(9)).toBe(caminhoAvatarUsuario(1));
        expect(caminhoAvatarUsuario(8)).toBe('/assets/kit/avatares/pessoa-01-azul.svg');
        expect(caminhoAvatarUsuario(null)).toBe('/assets/kit/avatares/pessoa-01-azul.svg');
    });
});

describe('arquivos do kit', () => {
    it('todo caminho usado pelo app existe em public/', async () => {
        // Keys only (lazy glob): the SVGs are never loaded, just listed from public/.
        const existentes = new Set(Object.keys(import.meta.glob('/public/assets/kit/**/*.svg')).map((caminho) => caminho.replace(/^\/public/, '')));
        const { ILUSTRACOES, AVATAR_CONVIDADO, caminhoAvatarUsuario } = await import('../shared/components/kitVisual.js');
        const categorias = ['notebook', 'tablet', 'celular', 'projetor', 'monitor', 'fone', 'microfone', 'caixa de som',
            'webcam', 'camera', 'mouse', 'teclado', 'carregador', 'cabo', 'extensao', 'roteador'];
        const caminhos = [
            ...Object.keys(ILUSTRACOES).map((nome) => caminhoIlustracao(nome as keyof typeof ILUSTRACOES)),
            ...categorias.map((categoria) => caminhoIconeEquipamento(categoria) as string),
            ...Array.from({ length: 8 }, (_, id) => caminhoAvatarUsuario(id)),
            AVATAR_CONVIDADO,
            '/assets/kit/ilustracoes/pagina-nao-encontrada.svg'
        ];
        const faltando = caminhos.filter((caminho) => !existentes.has(caminho));
        expect(faltando).toEqual([]);
    });
});
