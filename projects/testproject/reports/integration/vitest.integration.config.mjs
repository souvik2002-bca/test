
import path from "node:path";
export default {
  test: {
    root: "G:\\Ai power Automation tool testing  Automation\\test\\projects\\testproject\\integration",
    environment: "jsdom",
    globals: true,
    setupFiles: ["G:\\Ai power Automation tool testing  Automation\\test\\runner\\vitest.setup.ts"],
    include: ["**/*.{test,spec}.{ts,tsx,js,jsx}"],
  },
  resolve: {
    alias: {
      "@testing-library/react": path.resolve("G:\\Ai power Automation tool testing  Automation\\test", "node_modules/@testing-library/react"),
      "@testing-library/user-event": path.resolve("G:\\Ai power Automation tool testing  Automation\\test", "node_modules/@testing-library/user-event"),
      "@testing-library/jest-dom": path.resolve("G:\\Ai power Automation tool testing  Automation\\test", "node_modules/@testing-library/jest-dom"),
      "react": path.resolve("G:\\Ai power Automation tool testing  Automation\\test", "node_modules/react"),
      "react-dom": path.resolve("G:\\Ai power Automation tool testing  Automation\\test", "node_modules/react-dom"),
      ...{"@":"G:\\Ai power Automation tool testing  Automation\\testproject\\src"}
    }
  }
};
