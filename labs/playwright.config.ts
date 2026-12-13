import {defineConfig} from "@playwright/test";
export default defineConfig({testMatch:"**/*.spec.ts",use:{baseURL:process.env.BASE_URL||"http://localhost:3030",launchOptions:{executablePath:process.env.PW_CHROMIUM}},workers:1,timeout:35000});
