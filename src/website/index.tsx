import { render } from "preact";
import { App } from "./App.tsx";
import "./styles.css";

render(<App />, document.body);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  // This keeps a copy of the page on the device, so that it opens without a connection.
  navigator.serviceWorker.register("./serviceWorker.js");
}
