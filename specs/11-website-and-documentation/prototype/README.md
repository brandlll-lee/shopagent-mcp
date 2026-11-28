# Interface preview

Review the ShopAgent home page and documentation before production integration.

From the repository root, run:

```powershell
python -m http.server 8795 --bind 127.0.0.1 --directory specs/11-website-and-documentation/prototype
```

Open these pages:

- [Home](http://127.0.0.1:8795/)
- [Documentation](http://127.0.0.1:8795/#/docs/)
- [Connection guide](http://127.0.0.1:8795/#/docs/connect)
- [Tool reference](http://127.0.0.1:8795/#/docs/tools/search_products)

Check the layout, typography, spacing, and mobile navigation. Try language switching, light and dark themes, document search, code tabs, and code copy. Search matches page titles and summaries. Page copy copies the visible article text. These controls use local browser state.

The preview uses static examples and local font files. It makes no shopping or payment requests. Some tool fields and response fields are abbreviated for layout review. Full contracts remain in the repository guides.

HTML, CSS, JavaScript, and font assets live in this directory. The server listens only on this computer. Stop it with `Ctrl+C` in the terminal that started it.

After visual approval, integrate the accepted layouts and assets with the production Markdown pages and site build defined in [Spec 11](../spec.md).
