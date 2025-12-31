import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";

export function activate(context: vscode.ExtensionContext) {


  const provider: vscode.DocumentLinkProvider = {
    provideDocumentLinks(document) {
      const links: vscode.DocumentLink[] = [];
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.uri.toString() !== document.uri.toString()) {
        return links;
      }
      const cursor = editor.selection.active;
      const text = document.getText();

      // @import "xxx" or @import 'xxx'
      const regex = /@import\s+["']([^"']+)["']/g;

      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        const importPath = match[1];

        const start = document.positionAt(match.index);
        const end = document.positionAt(match.index + match[0].length);

        const fullMatch = match[0];

        const fullStart = match.index;

        // "path" の開始位置を計算
        const pathStart =
          fullStart + fullMatch.indexOf(importPath);
        const pathEnd = 
          pathStart + importPath.length;

        const baseDir = path.dirname(document.uri.fsPath);
        const targetPath = path.resolve(baseDir, importPath);

        const targetUri = vscode.Uri.file(targetPath);
        const range = new vscode.Range(
              document.positionAt(pathStart),
              document.positionAt(pathEnd)
            );

        // // --- 条件①：カーソルがこの Range 内にあるか ---
        // if (!range.contains(cursor)) {
        //   continue;
        // }

        // // --- 条件②：ファイルが存在するか ---
        // const resolvedPath = path.resolve(baseDir, importPath);

        // if (!fs.existsSync(resolvedPath)) {
        //   console.log(`File does not exist: ${resolvedPath}`);
        //   continue;
        // }
        
        links.push(
          new vscode.DocumentLink(
            range,
            targetUri
          )
        );
      }

      return links;
    }    
  };


  context.subscriptions.push(
    vscode.languages.registerDocumentLinkProvider(
      { language: "markdown" },
      provider
    )
  );
  
  // const disposable = vscode.commands.registerCommand(
  //   "markdownImportJump.changeTextColor",
  //   async () => {
  //     const editor = vscode.window.activeTextEditor;
  //     if (!editor) {
  //       return;
  //     }

  //     const selection = editor.selection;
  //     if (selection.isEmpty) {
  //       vscode.window.showInformationMessage("テキストを選択してください");
  //       return;
  //     }

  //     const selectedText = editor.document.getText(selection);

  //     // とりあえず固定色（後で選択式にできる）
  //     // const color = "red";
  //     const color = await vscode.window.showQuickPick(
  //       ["red", "blue", "green", "orange"],
  //       { placeHolder: "文字色を選択" }
  //     );

  //     const replaced = `<span style="color:${color}">${selectedText}</span>`;

  //     editor.edit(editBuilder => {
  //       editBuilder.replace(selection, replaced);
  //     });
  //   }
  // );

  // context.subscriptions.push(disposable);
  // vscode.window.onDidChangeTextEditorSelection(() => {
  //   vscode.commands.executeCommand("editor.action.detectLinks");
  // });

  // const watcher = vscode.workspace.createFileSystemWatcher("**/*");

  // watcher.onDidCreate(() => {
  //   vscode.commands.executeCommand("editor.action.detectLinks");
  // });

  // watcher.onDidDelete(() => {
  //   vscode.commands.executeCommand("editor.action.detectLinks");
  // });


context.subscriptions.push(
  vscode.commands.registerCommand(
    "markdownImportJump.changeTextColor",
    () => toggleColor()
  )
);


}

export function deactivate() {}


function toggleColor() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return;

  const selection = editor.selection;
  // if (selection.isEmpty) return;

  const document = editor.document;
  let selectedText: string;
  let targetRange: vscode.Range;
  let prefix = "";
  if (selection.isEmpty) {
    // カーソルのある行を対象にする
    const line = document.lineAt(selection.active.line);
    selectedText = line.text;

    console.log("No selection - use current line:: " + selectedText);

    const text = line.text;

    // Markdown 箇条書き判定
    const matchPrefix = text.match(/^(\s*[-*+]\s+)(.*)$/);

    if (matchPrefix) {
      prefix = matchPrefix[1];      // "- " や "  - "
      selectedText = matchPrefix[2];  // 箇条書きの中身
      targetRange = new vscode.Range(
          line.range.start.translate(0, prefix.length),
          line.range.end
      );
    } else {
      selectedText = text;
      targetRange = line.range;
    }

  } else {
      // 通常の選択範囲
      selectedText = document.getText(selection);
      targetRange = selection;
  }

  const spanRegex =
    /^<span\s+style=["']color:\s*([^;"']+)["']>([\s\S]*)<\/span>$/;

  const match = selectedText.match(spanRegex);

  editor.edit(async editBuilder => {
    if (match) {
      // --- すでに span → 元に戻す ---
      editBuilder.replace(targetRange, match[2]);
    } else {
      // --- 新規に span で囲む ---
      const colors =
        vscode.workspace
          .getConfiguration()
          .get<string[]>("markdownColorToggle.colors") ?? [];

      if (colors.length === 0) return;

      const pickedColor = await vscode.window.showQuickPick(colors, {
          placeHolder: "Select text color"
        });
        
      //const color = colors[0]; // 今回は先頭（後で切替可能）

      // const wrapped = `<span style="color: ${pickedColor}">${selectedText}</span>`;
      // editBuilder.replace(selection, wrapped);



  //     const color = await vscode.window.showQuickPick(
  //       ["red", "blue", "green", "orange"],
  //       { placeHolder: "文字色を選択" }
  //     );

      const replaced = `<span style="color:${pickedColor}">${selectedText}</span>`;

      editor.edit(editBuilder => {
        editBuilder.replace(targetRange, replaced);
      });



    }
  });
}
