/** Detect obfuscation, never decode fonts or guess private-use glyph values. */
export const isObfuscatedSalary = value => /[\p{Co}\uFFFD\u25A1]/u.test(value || '');
export const plaintextSalary = value => typeof value === 'string' && value.trim() && !isObfuscatedSalary(value) ? value.trim() : null;
export const salaryLabel = value => plaintextSalary(value) || '薪资待核对';
