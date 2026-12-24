/**
 * Làm sạch cú pháp Markdown (*, **, ##, ###, `) trước khi copy đăng lên
 * Threads / Facebook / LinkedIn, nhưng vẫn GIỮ NGUYÊN hashtag thật (#tuyendung).
 */
export function cleanTextForSocialCopy(input: string): string {
  return (
    input
      // Bỏ tiêu đề Markdown dạng "## Mô tả" hoặc "### Yêu cầu" (có khoảng trắng sau #)
      .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
      // Chuyển gạch đầu dòng "* item" thành "• item"
      .replace(/^[ \t]*\*[ \t]+/gm, "• ")
      // Bỏ in đậm/in nghiêng Markdown **text**, ***text***, *text*, __text__
      .replace(/\*{1,3}([^*\n]+)\*{1,3}/g, "$1")
      .replace(/__([^_\n]+)__/g, "$1")
      // Bỏ dấu * đơn lẻ còn sót
      .replace(/\*/g, "")
      // Bỏ backtick Markdown
      .replace(/`+/g, "")
      // Gọn dòng trống dư thừa (tối đa 2 dòng liên tiếp)
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}
