import { contextBridge } from "electron";

contextBridge.exposeInMainWorld("fixturePreload", { loaded: true });
