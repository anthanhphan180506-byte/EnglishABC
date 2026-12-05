import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
// Cổng cố định 5173 cho cả chạy phát triển và chạy bản đóng gói: dữ liệu lưu trong trình duyệt gắn với địa chỉ
// (http://localhost:5173), đổi cổng thì trình duyệt coi là một nơi lưu khác và sẽ thấy dữ liệu trống.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  server: { port: 5173, strictPort: true, open: true },
  preview: { port: 5173, strictPort: true, open: true },
});
