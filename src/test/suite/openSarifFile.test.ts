import * as assert from "assert";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { mock } from "node:test";
import * as vscode from "vscode";
import { resolveSarifFilePaths } from "../../extension/operations/openSarifFile";

suite("SARIF file paths", () => {
    teardown(() => mock.restoreAll());

    test("resolves the report and base folder against the first workspace folder containing the report", () => {
        const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sarif-roots-"));
        const first = path.join(temp, "first");
        const second = path.join(temp, "second");
        try {
            for (const folder of [first, second]) {
                fs.mkdirSync(folder);
                fs.writeFileSync(path.join(folder, "report.sarif"), "");
            }
            const roots = [temp, first, second].map((folder, index) => ({ uri: vscode.Uri.file(folder), name: path.basename(folder), index }));
            mock.getter(vscode.workspace, "workspaceFolders", () => roots);
            assert.deepStrictEqual(resolveSarifFilePaths("report.sarif", "src"), {
                sarifPath: path.join(first, "report.sarif"),
                baseFolder: path.join(first, "src"),
            });
        } finally {
            fs.rmSync(temp, { recursive: true, force: true });
        }
    });

    test("keeps a relative report unchanged without a workspace folder", () => {
        mock.getter(vscode.workspace, "workspaceFolders", () => undefined);
        assert.deepStrictEqual(resolveSarifFilePaths("report.sarif", "src"), { sarifPath: "report.sarif", baseFolder: "src" });
    });

    test("uses the first workspace folder when the report does not exist yet", () => {
        const root = { uri: vscode.Uri.file(__dirname), name: "root", index: 0 };
        mock.getter(vscode.workspace, "workspaceFolders", () => [root]);
        assert.deepStrictEqual(resolveSarifFilePaths("missing-report.sarif", "src"), {
            sarifPath: path.join(__dirname, "missing-report.sarif"),
            baseFolder: path.join(__dirname, "src"),
        });
    });

    test("resolves a relative base folder for an absolute report inside its workspace", () => {
        const root = { uri: vscode.Uri.file(__dirname), name: "root", index: 0 };
        mock.method(vscode.workspace, "getWorkspaceFolder", () => root);
        const sarifPath = path.join(__dirname, "report.sarif");
        assert.deepStrictEqual(resolveSarifFilePaths(sarifPath, "src"), {
            sarifPath,
            baseFolder: path.join(__dirname, "src"),
        });
    });

    test("keeps a relative base folder for an absolute report outside the workspace", () => {
        mock.method(vscode.workspace, "getWorkspaceFolder", () => undefined);
        const sarifPath = path.join(__dirname, "report.sarif");
        assert.deepStrictEqual(resolveSarifFilePaths(sarifPath, "src"), { sarifPath, baseFolder: "src" });
    });

    test("absolute paths skip workspace lookup", () => {
        mock.getter(vscode.workspace, "workspaceFolders", () => assert.fail("unexpected workspace lookup"));
        mock.method(vscode.workspace, "getWorkspaceFolder", () => assert.fail("unexpected workspace lookup"));
        const sarifPath = path.join(__dirname, "report.sarif");
        assert.deepStrictEqual(resolveSarifFilePaths(sarifPath), { sarifPath, baseFolder: undefined });
        assert.deepStrictEqual(resolveSarifFilePaths(sarifPath, __dirname), { sarifPath, baseFolder: __dirname });
    });
});
