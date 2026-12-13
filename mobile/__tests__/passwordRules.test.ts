import { isStrongPassword, passwordChecks } from '../src/lib/passwordRules';

const failing = (password: string) => passwordChecks(password).filter((c) => !c.ok).map((c) => c.key);

describe('passwordChecks', () => {
  it('marca todo como pendiente con una contraseña vacía', () => {
    expect(failing('')).toEqual(['length', 'lower', 'upper', 'number', 'symbol']);
  });

  it('dice exactamente qué falta', () => {
    expect(failing('una-contrasena-larga-123')).toEqual(['upper']);
    expect(failing('UNA-CONTRASENA-LARGA-123')).toEqual(['lower']);
    expect(failing('Una-contrasena-larga-abc')).toEqual(['number']);
    expect(failing('UnaContrasenaLarga123')).toEqual(['symbol']);
    expect(failing('Ab1!')).toEqual(['length']);
  });

  it('reconoce mayúsculas y minúsculas con acentos y eñes', () => {
    expect(failing('Ñandú-contraseña-1')).toEqual([]);
  });

  it('un espacio no cuenta como símbolo', () => {
    expect(failing('Una contrasena larga 123')).toEqual(['symbol']);
  });
});

describe('isStrongPassword', () => {
  it('acepta una contraseña que cumple todo', () => {
    expect(isStrongPassword('Abcdefgh1!')).toBe(true);
  });

  it('rechaza si falta cualquier requisito', () => {
    expect(isStrongPassword('abcdefgh1!')).toBe(false);
    expect(isStrongPassword('Abcdefghi!')).toBe(false);
  });

  it('rechaza si pasa los 72 caracteres (el servidor también lo hace)', () => {
    expect(isStrongPassword('Aa1!' + 'x'.repeat(69))).toBe(false);
    expect(isStrongPassword('Aa1!' + 'x'.repeat(68))).toBe(true);
  });
});
