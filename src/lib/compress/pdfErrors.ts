/**
 * Run one step of pdf.js or pdf-lib, and say in this app's own words what is
 * wrong with the file when it fails.
 *
 * Sorted here, not by matching text in `itemText.ts`: on a damaged file pdf-lib
 * mostly falls over rather than complains ("Cannot read properties of undefined"),
 * and that wording is the browser's, so there is no list of it to keep.
 */
export async function readingPdf<T>(step: () => T | Promise<T>): Promise<T> {
  try {
    return await step()
  } catch (err) {
    const { name = '', message = String(err) } = (err ?? {}) as Partial<Error>
    // pdf.js names its password error. pdf-lib's is a plain Error, and pdf.js
    // meets encryption it doesn't know with "unsupported encryption algorithm".
    if (name === 'PasswordException' || /encrypt/i.test(message)) {
      throw new Error('This PDF is password-protected. Remove the password, then add the file again')
    }
    // Running out of memory says nothing about the file.
    if (/memory|allocation/i.test(message)) throw err
    throw new Error('This PDF couldn’t be read. It may be damaged, or not really a PDF')
  }
}
