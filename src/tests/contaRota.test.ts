import { describe, expect, it } from 'vitest';
import { rotaDoSlug, rotaDoPainel } from '../core/layout/appRoutes.js';

describe('Minha conta route', () => {
    it('is one signed-in panel', () => {
        expect(rotaDoSlug('conta')).toMatchObject({ painelId: 'panel-conta', acesso: 'autenticado' });
        expect(rotaDoPainel('panel-conta')?.slug).toBe('conta');
    });

    it('keeps the old Perfil and Segurança links working', () => {
        expect(rotaDoSlug('perfil')?.slug).toBe('conta');
        expect(rotaDoSlug('seguranca')?.slug).toBe('conta');
    });
});
