// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { TEMPLATE } from './view/template';
import { ReferenceItem } from './types/referenct';

// 数据管理类
class ReferenceDataManager {
	private references: ReferenceItem[] = [];
	private globalReferences: ReferenceItem[] = [];
	private workspaceReferences: ReferenceItem[] = [];
	private storagePath: string;
	private workspaceStoragePath: string | undefined;
	private forceUseGlobal: boolean = false; // 强制使用全局存储的标志

	constructor(context: vscode.ExtensionContext) {
		// 获取全局存储路径
		this.storagePath = path.join(context.globalStorageUri.fsPath, 'references.json');
		// 确保存储目录存在
		fs.mkdirSync(path.dirname(this.storagePath), { recursive: true });
		
		// 尝试获取工作空间存储路径
		this.workspaceStoragePath = this.getWorkspaceStoragePath();
		
		// 加载数据
		this.loadReferences();
	}

	// 获取工作空间存储路径
	public getWorkspaceStoragePath(): string | undefined {
		const workspaceFolders = vscode.workspace.workspaceFolders;
		if (!workspaceFolders || workspaceFolders.length === 0) {
			return undefined;
		}

		// 优先检查工作空间根目录下的 references.json
		const workspaceRootPath = workspaceFolders[0].uri.fsPath;
		const workspaceReferencesPath = path.join(workspaceRootPath, 'references.json');
		
		// 如果工作空间根目录下存在 references.json，则使用它
		if (fs.existsSync(workspaceReferencesPath)) {
			return workspaceReferencesPath;
		}

		// 否则检查 .vscode 目录下的 references.json
		const vscodeDirPath = path.join(workspaceRootPath, '.vscode');
		const vscodeReferencesPath = path.join(vscodeDirPath, 'references.json');
		
		// 确保 .vscode 目录存在
		if (!fs.existsSync(vscodeDirPath)) {
			return undefined;
		}

		// 如果 .vscode 目录下存在 references.json，则使用它
		if (fs.existsSync(vscodeReferencesPath)) {
			return vscodeReferencesPath;
		}

		return undefined;
	}

	// 加载引用数据
	private loadReferences(): void {
		try {
			// 始终加载全局引用
			if (fs.existsSync(this.storagePath)) {
				const data = fs.readFileSync(this.storagePath, 'utf8');
				this.globalReferences = JSON.parse(data);
				console.log(`Loaded global references from: ${this.storagePath}`);
			} else {
				this.globalReferences = [];
			}
			
			// 如果工作空间有 references.json，则加载工作空间的
			if (this.workspaceStoragePath && fs.existsSync(this.workspaceStoragePath)) {
				const data = fs.readFileSync(this.workspaceStoragePath, 'utf8');
				this.workspaceReferences = JSON.parse(data);
				console.log(`Loaded workspace references from: ${this.workspaceStoragePath}`);
			} else {
				this.workspaceReferences = [];
			}
			
			// 根据当前数据源设置主引用列表
			this.updateMainReferences();
		} catch (error) {
			console.error('Failed to load references:', error);
			this.globalReferences = [];
			this.workspaceReferences = [];
			this.references = [];
		}
	}
	
	// 更新主引用列表
	private updateMainReferences(): void {
		// 如果强制使用全局存储，或者工作空间没有 references.json，则使用全局引用
		if (this.forceUseGlobal || !this.workspaceStoragePath) {
			this.references = [...this.globalReferences];
		} else {
			// 否则使用工作空间引用
			this.references = [...this.workspaceReferences];
		}
	}

	// 保存引用数据
	private saveReferences(): void {
		try {
			// 如果强制使用全局存储，或者工作空间没有 references.json，则保存到全局存储
			if (this.forceUseGlobal || !this.workspaceStoragePath) {
				fs.writeFileSync(this.storagePath, JSON.stringify(this.references, null, 2), 'utf8');
				console.log(`Saved references to global storage: ${this.storagePath}`);
			} else {
				// 否则保存到工作空间
				fs.writeFileSync(this.workspaceStoragePath, JSON.stringify(this.references, null, 2), 'utf8');
				console.log(`Saved references to workspace: ${this.workspaceStoragePath}`);
			}
			
			// 重新加载引用数据以保持同步
			this.loadReferences();
		} catch (error) {
			console.error('Failed to save references:', error);
		}
	}

	// 添加引用项
	addReference(reference: Omit<ReferenceItem, 'id' | 'createdAt' | 'updatedAt'>): ReferenceItem {
		const now = new Date().toISOString();
		const newReference: ReferenceItem = {
			...reference,
			id: `ref-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
			createdAt: now,
			updatedAt: now
		};
		this.references.push(newReference);
		this.saveReferences();
		return newReference;
	}

	// 获取所有引用项
	getReferences(): ReferenceItem[] {
		return [...this.references];
	}
	
	// 获取全局引用项
	getGlobalReferences(): ReferenceItem[] {
		return [...this.globalReferences];
	}
	
	// 获取工作空间引用项
	getWorkspaceReferences(): ReferenceItem[] {
		return [...this.workspaceReferences];
	}

	// 更新引用项顺序
	updateOrder(newOrder: string[]): void {
		const newReferences: ReferenceItem[] = [];
		newOrder.forEach(id => {
			const ref = this.references.find(r => r.id === id);
			if (ref) {
				newReferences.push(ref);
			}
		});
		// 添加未在新顺序中的引用项
		this.references.forEach(ref => {
			if (!newOrder.includes(ref.id)) {
				newReferences.push(ref);
			}
		});
		this.references = newReferences;
		this.saveReferences();
	}

	// 删除引用项
	deleteReference(id: string): void {
		this.references = this.references.filter(r => r.id !== id);
		this.saveReferences();
	}

	// 更新引用项标题
	updateReferenceTitle(id: string, title: string): void {
		const reference = this.references.find(r => r.id === id);
		if (reference) {
			reference.title = title;
			reference.updatedAt = new Date().toISOString();
			this.saveReferences();
		}
	}
	
	// 更新引用项目标文件路径
	updateReferenceTargetFilePath(id: string, targetFilePath: string): void {
		const reference = this.references.find(r => r.id === id);
		if (reference) {
			reference.targetFilePath = targetFilePath;
			reference.updatedAt = new Date().toISOString();
			this.saveReferences();
		}
	}

	// 获取存储路径
	getStoragePath(): string {
		// 如果强制使用全局存储，或者工作空间没有 references.json，则返回全局存储路径
		if (this.forceUseGlobal || !this.workspaceStoragePath) {
			return this.storagePath;
		}
		// 否则返回工作空间路径
		return this.workspaceStoragePath;
	}

	// 创建工作空间的 references.json 文件
	createWorkspaceReferences(useVscodeDir: boolean = false): string | undefined {
		const workspaceFolders = vscode.workspace.workspaceFolders;
		if (!workspaceFolders || workspaceFolders.length === 0) {
			vscode.window.showErrorMessage('没有打开的工作区');
			return undefined;
		}

		const workspaceRootPath = workspaceFolders[0].uri.fsPath;
		let workspaceReferencesPath: string;

		if (useVscodeDir) {
			// 在 .vscode 目录下创建 references.json
			const vscodeDirPath = path.join(workspaceRootPath, '.vscode');
			// 确保 .vscode 目录存在
			if (!fs.existsSync(vscodeDirPath)) {
				fs.mkdirSync(vscodeDirPath, { recursive: true });
			}
			workspaceReferencesPath = path.join(vscodeDirPath, 'references.json');
		} else {
			// 在工作区根目录下创建 references.json
			workspaceReferencesPath = path.join(workspaceRootPath, 'references.json');
		}

		// 如果文件不存在，则创建空文件
		if (!fs.existsSync(workspaceReferencesPath)) {
			fs.writeFileSync(workspaceReferencesPath, JSON.stringify([], null, 2), 'utf8');
		}

		// 更新工作空间存储路径
		this.workspaceStoragePath = workspaceReferencesPath;

		// 如果全局存储中有数据，则复制到工作空间
		if (fs.existsSync(this.storagePath)) {
			try {
				const globalData = fs.readFileSync(this.storagePath, 'utf8');
				const globalReferences = JSON.parse(globalData);
				
				// 如果工作空间文件为空，则复制全局数据
				const workspaceData = fs.readFileSync(workspaceReferencesPath, 'utf8');
				const workspaceReferences = JSON.parse(workspaceData);
				
				if (workspaceReferences.length === 0) {
					fs.writeFileSync(workspaceReferencesPath, globalData, 'utf8');
					this.references = globalReferences;
				}
			} catch (error) {
				console.error('Failed to copy global references to workspace:', error);
			}
		} else {
			// 加载工作空间数据
			this.loadReferences();
		}

		return workspaceReferencesPath;
	}

	// 刷新引用数据源
	refreshDataSource(): void {
		// 重新获取工作空间存储路径
		this.workspaceStoragePath = this.getWorkspaceStoragePath();
		
		// 重新加载数据
		this.loadReferences();
		
		// 输出当前使用的数据源
		if (this.workspaceStoragePath) {
			console.log(`刷新完成，当前使用工作空间数据源: ${this.workspaceStoragePath}`);
		} else {
			console.log(`刷新完成，当前使用全局数据源: ${this.storagePath}`);
		}
	}

	// 获取当前使用的数据源类型
	getDataSourceType(): { type: 'workspace' | 'global', path: string } {
		if (this.forceUseGlobal || !this.workspaceStoragePath) {
			return { type: 'global', path: this.storagePath };
		} else {
			return { type: 'workspace', path: this.workspaceStoragePath };
		}
	}

	// 切换数据源
	switchDataSource(useGlobal: boolean): { success: boolean, message: string } {
		// 如果目标数据源与当前一致，则无需切换
		const currentDataSource = this.getDataSourceType();
		if ((useGlobal && currentDataSource.type === 'global') || (!useGlobal && currentDataSource.type === 'workspace')) {
			return { success: false, message: '已经在使用指定的数据源' };
		}

		// 如果要切换到工作空间，但工作空间没有 references.json，则提示用户
		if (!useGlobal && !this.workspaceStoragePath) {
			return { success: false, message: '工作空间中没有 references.json 文件，无法切换到工作空间数据源' };
		}

		// 设置强制使用全局存储的标志
		this.forceUseGlobal = useGlobal;

		// 更新主引用列表
		this.updateMainReferences();

		// 返回成功消息
		const newDataSource = this.getDataSourceType();
		return { 
			success: true, 
			message: `已切换到${newDataSource.type === 'global' ? '全局' : '工作空间'}数据源: ${newDataSource.path}` 
		};
	}

	// 检查是否强制使用全局存储
	isForceUsingGlobal(): boolean {
		return this.forceUseGlobal;
	}

	}

// Webview视图提供器
class FileRefTagsViewProvider implements vscode.WebviewViewProvider {
	private _webviewView?: vscode.WebviewView;
	private _dataManager: ReferenceDataManager;
	private _showAllReferences: boolean = false; // 是否显示全部引用

	constructor(private readonly _extensionUri: vscode.Uri, dataManager: ReferenceDataManager) {
		this._dataManager = dataManager;
	}

	resolveWebviewView(
		webviewView: vscode.WebviewView,
		context: vscode.WebviewViewResolveContext,
		_token: vscode.CancellationToken
	) {
		this._webviewView = webviewView;

		// Set the webview options
		webviewView.webview.options = {
			// Allow scripts in the webview
			enableScripts: true,
			localResourceRoots: [this._extensionUri]
		};

		// Set the webview HTML content
		webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

		// Handle messages from the webview
		webviewView.webview.onDidReceiveMessage(
			message => {
				switch (message.command) {
					case 'getReferences':
						this._sendReferences();
						return;
					case 'updateOrder':
						this._dataManager.updateOrder(message.order);
						this._sendReferences();
						return;
					case 'deleteReference':
						this._dataManager.deleteReference(message.id);
						this._sendReferences();
						return;
					case 'jumpToReference':
						this._jumpToReference(message.id);
						return;
					case 'showStorageLocation':
						this._showStorageLocation();
						return;
					case 'updateReferenceTitle':
						this._dataManager.updateReferenceTitle(message.id, message.title);
						this._sendReferences();
						return;
					case 'toggleShowAllReferences':
						this.toggleShowAllReferences();
						return;
				}
			},
			undefined,
			// No need for a disposal token here since webviewView is already tracked
		);

		// Handle view state changes
		webviewView.onDidChangeVisibility(() => {
			if (webviewView.visible) {
				// Update the view when it becomes visible
				this._sendReferences();
			}
		});

		// 监听主题变化
		// 注意：VS Code的CSS变量会自动更新，但为了确保兼容性，我们在主题变化时重新设置HTML
		const themeChangeDisposable = vscode.window.onDidChangeActiveColorTheme(() => {
			if (this._webviewView?.visible) {
				// 重新设置HTML内容以应用新的主题变量
				// CSS变量会自动更新，但重新设置HTML可以确保所有样式都正确应用
				this._webviewView.webview.html = this._getHtmlForWebview(this._webviewView.webview);
				// 重新发送引用数据以恢复状态
				setTimeout(() => {
					this._sendReferences();
				}, 50);
			}
		});

		// 将主题变化监听器添加到webview的dispose中
		webviewView.onDidDispose(() => {
			themeChangeDisposable.dispose();
		});
	}

	// 发送引用数据到webview
	private _sendReferences(): void {
		if (this._webviewView) {
			const currentReferences = this._dataManager.getReferences();
			const globalReferences = this._dataManager.getGlobalReferences();
			const workspaceReferences = this._dataManager.getWorkspaceReferences();
			const dataSourceType = this._dataManager.getDataSourceType();
			const hasWorkspaceFile = this._dataManager.getWorkspaceStoragePath() !== undefined;
			
			// 确定要显示的引用
			let primaryReferences: ReferenceItem[] = [];
			let secondaryReferences: ReferenceItem[] = [];
			let primaryLabel = '';
			let secondaryLabel = '';
			
			if (dataSourceType.type === 'global') {
				// 当前是全局引用，显示全局引用
				primaryReferences = globalReferences;
				primaryLabel = '全局引用';
				
				// 如果显示全部且存在工作空间引用，则显示工作空间引用
				if (this._showAllReferences && workspaceReferences.length > 0) {
					secondaryReferences = workspaceReferences;
					secondaryLabel = '工作空间引用';
				}
			} else {
				// 当前是工作空间引用，显示工作空间引用
				primaryReferences = workspaceReferences;
				primaryLabel = '工作空间引用';
				
				// 如果显示全部，则显示全局引用
				if (this._showAllReferences) {
					secondaryReferences = globalReferences;
					secondaryLabel = '全局引用';
				}
			}
			
			this._webviewView.webview.postMessage({
				command: 'updateReferences',
				primaryReferences: primaryReferences,
				secondaryReferences: secondaryReferences,
				primaryLabel: primaryLabel,
				secondaryLabel: secondaryLabel,
				showAllReferences: this._showAllReferences,
				currentDataSource: dataSourceType.type,
				hasWorkspaceFile: hasWorkspaceFile
			});
		}
	}

	// 跳转到引用位置
	private async _jumpToReference(id: string): Promise<void> {
		// 首先从当前引用中查找
		let reference = this._dataManager.getReferences().find(r => r.id === id);
		
		// 如果没找到，从全局引用中查找
		if (!reference) {
			reference = this._dataManager.getGlobalReferences().find(r => r.id === id);
		}
		
		// 如果还没找到，从工作空间引用中查找
		if (!reference) {
			reference = this._dataManager.getWorkspaceReferences().find(r => r.id === id);
		}
		
		if (!reference) {
			return;
		}

		try {
			switch (reference.type) {
				case 'file':
					// 直接跳转到文件
					if (reference.filePath) {
						const uri = vscode.Uri.file(reference.filePath);
						await vscode.window.showTextDocument(uri);
					}
					break;
				case 'file-snippet':
					// 跳转到文件并搜索代码片段
					if (reference.filePath && reference.snippet) {
						const uri = vscode.Uri.file(reference.filePath);
						const textEditor = await vscode.window.showTextDocument(uri);
						const doc = textEditor.document;
						// 搜索代码片段
						const text = doc.getText();
						const index = text.indexOf(reference.snippet);
						if (index !== -1) {
							const startPosition = doc.positionAt(index);
							const endPosition = doc.positionAt(index + reference.snippet.length);
							const range = new vscode.Range(startPosition, endPosition);
							await vscode.window.showTextDocument(uri, { selection: range });
							// 确保选中的内容可见
							await textEditor.revealRange(range, vscode.TextEditorRevealType.InCenter);
						} else {
							vscode.window.showWarningMessage('代码片段已不存在于文件中');
						}
					}
					break;
				case 'global-snippet':
					// 全局搜索代码片段
					if (reference.snippet) {
						// 尝试使用层级搜索算法
						await this._jumpToGlobalSnippetWithHierarchy(reference);
					}
					break;
				case 'comment':
					// 注释项，无跳转功能
					break;
			}
		} catch (error) {
			console.error('Failed to jump to reference:', error);
			vscode.window.showErrorMessage('跳转到引用失败');
		}
	}

	// 通知webview更新引用数据
	notifyUpdate(): void {
		this._sendReferences();
	}

	// 显示存储位置
	private async _showStorageLocation(): Promise<void> {
		try {
			if ('getStoragePath' in this._dataManager) {
				const storagePath = (this._dataManager as any).getStoragePath();
				const uri = vscode.Uri.file(storagePath);

				// 显示文件在资源管理器中
				await vscode.commands.executeCommand('revealFileInOS', uri);
				// 同时在编辑器中打开文件
				await vscode.window.showTextDocument(uri);
			} else {
				vscode.window.showErrorMessage('无法获取存储路径');
			}
		} catch (error) {
			console.error('显示存储位置失败:', error);
			vscode.window.showErrorMessage('显示存储位置失败，可能需要先有引用数据才行');
		}
	}

	// 生成webview HTML
	private _getHtmlForWebview(webview: vscode.Webview): string {
		return TEMPLATE;
	}

	// 使用层级搜索跳转到全局代码片段
	private async _jumpToGlobalSnippetWithHierarchy(reference: ReferenceItem): Promise<void> {
		if (!reference.snippet) {
			return;
		}

		const snippet = reference.snippet;
		
		// 首先尝试在记录的文件路径中查找
		if (reference.targetFilePath) {
			const foundFilePath = await this._searchAndJumpInFile(reference.targetFilePath, snippet);
			if (foundFilePath) {
				return;
			}
		}

		// 如果在记录的文件中没有找到，则使用层级搜索
		if (reference.targetFilePath) {
			const foundInHierarchy = await this._hierarchicalSearchAndJump(reference.targetFilePath, snippet, reference.id);
			if (foundInHierarchy) {
				return;
			}
		}

		// 如果层级搜索没有找到，则进行全局搜索
		await this._globalSearchAndJump(reference);
	}

	// 在指定文件中搜索代码片段并跳转
	private async _searchAndJumpInFile(filePath: string, snippet: string): Promise<string | null> {
		if (!snippet) {
			return null;
		}
		
		try {
			const uri = vscode.Uri.file(filePath);
			const doc = await vscode.workspace.openTextDocument(uri);
			const text = doc.getText();
			const index = text.indexOf(snippet);
			
			if (index !== -1) {
				const textEditor = await vscode.window.showTextDocument(uri);
				const startPosition = doc.positionAt(index);
				const endPosition = doc.positionAt(index + snippet.length);
				const range = new vscode.Range(startPosition, endPosition);
				
				await vscode.window.showTextDocument(uri, { selection: range });
				// 确保选中的内容可见
				await textEditor.revealRange(range, vscode.TextEditorRevealType.InCenter);
				
				return filePath;  // 返回找到的文件路径
			}
		} catch (error) {
			console.error('无法在文件中搜索代码片段:', filePath, error);
		}
		
		return null;
	}
	
	// 层级搜索并在找到后跳转
	private async _hierarchicalSearchAndJump(originalFilePath: string, snippet: string, referenceId: string): Promise<boolean> {
		// 首先在原始文件所在目录搜索
		const originalDir = path.dirname(originalFilePath);
		
		console.log(`在文件所在目录 ${originalDir} 中搜索代码片段: ${snippet}`);
		
		// 搜索当前目录下的所有文件
		const currentDirFiles = await vscode.workspace.findFiles(`${originalDir.replace(/\\/g, '/')}/**`, '**/node_modules/**');
		
		for (const file of currentDirFiles) {
			const foundFilePath = await this._searchAndJumpInFile(file.fsPath, snippet);
			if (foundFilePath) {
				// 更新记录的文件路径
				this._dataManager.updateReferenceTargetFilePath(referenceId, foundFilePath);
				return true;
			}
		}
		
		// 如果在当前目录没找到，向上递归搜索父级目录
		let parentDir = path.dirname(originalDir);
		const rootPath = path.parse(originalDir).root; // 获取盘符或根目录
		
		while (parentDir !== rootPath && parentDir !== '.') {
			console.log(`在父级目录 ${parentDir} 中搜索代码片段: ${snippet}`);
			
			// 搜索当前父目录下的所有文件
			const parentDirFiles = await vscode.workspace.findFiles(`${parentDir.replace(/\\/g, '/')}/**`, '**/node_modules/**');
			
			for (const file of parentDirFiles) {
				const foundFilePath = await this._searchAndJumpInFile(file.fsPath, snippet);
				if (foundFilePath) {
					// 更新记录的文件路径
					this._dataManager.updateReferenceTargetFilePath(referenceId, foundFilePath);
					return true;
				}
			}
			
			// 继续向上一级目录搜索
			const nextParentDir = path.dirname(parentDir);
			if (nextParentDir === parentDir) {
				// 已经到达根目录
				break;
			}
			parentDir = nextParentDir;
		}
		
		return false;
	}
	
	// 全局搜索并在找到后跳转
	private async _globalSearchAndJump(reference: ReferenceItem): Promise<void> {
		if (!reference.snippet) {
			return;
		}
		
		const snippet = reference.snippet;
		
		// 先获取当前工作区的所有文件
		const files = await vscode.workspace.findFiles('**/*', '**/node_modules/**', 10000);
		console.log('全局搜索文件数量:', files.length);

		let matchCount = 0;
		let matchFile: vscode.Uri | undefined;
		let matchStartPosition: vscode.Position | undefined;
		let matchEndPosition: vscode.Position | undefined;

		// 遍历文件，查找包含代码片段的文件
		for (const file of files) {
			try {
				const doc = await vscode.workspace.openTextDocument(file);
				const text = doc.getText();
				const index = text.indexOf(snippet);
				if (index !== -1) {
					matchCount++;
					matchFile = file;
					matchStartPosition = doc.positionAt(index);
					matchEndPosition = doc.positionAt(index + snippet.length);
					// 如果超过1个匹配，就可以提前结束
					if (matchCount > 1) {
						break;
					}
				}
			} catch (error) {
				// 忽略无法打开的文件
				console.error('无法打开文件:', file.fsPath, error);
				continue;
			}
		}

		console.log('匹配数量:', matchCount);

		if (matchCount === 1 && matchFile && matchStartPosition && matchEndPosition) {
			const textEditor = await vscode.window.showTextDocument(matchFile);
			const range = new vscode.Range(matchStartPosition, matchEndPosition);
			await vscode.window.showTextDocument(matchFile, { selection: range });
			// 确保选中的内容可见
			await textEditor.revealRange(range, vscode.TextEditorRevealType.InCenter);
			
			// 更新记录的文件路径
			if (reference.targetFilePath !== matchFile.fsPath) {
				this._dataManager.updateReferenceTargetFilePath(reference.id, matchFile.fsPath);
			}
		} else if (matchCount === 0) {
			vscode.window.showWarningMessage('未找到匹配的代码片段');
		} else {
			vscode.window.showWarningMessage('代码片段已不是全局唯一');
		}
	}

	// 切换是否显示全部引用
	private toggleShowAllReferences(): void {
		this._showAllReferences = !this._showAllReferences;
		this._sendReferences();
	}
}

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {

	// Use the console to output diagnostic information (console.log) and errors (console.error)
	// This line of code will only be executed once when your extension is activated
	console.log('Congratulations, your extension "file-ref-tags" is now active!');

	// 初始化数据管理器
	const dataManager = new ReferenceDataManager(context);

	// 创建状态栏指示器
	const dataSourceStatusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
	dataSourceStatusBarItem.command = 'file-ref-tags.switchDataSource';
	
	// 更新状态栏指示器
	const updateDataSourceStatusBar = () => {
		const dataSourceInfo = dataManager.getDataSourceType();
		const isForcedGlobal = dataManager.isForceUsingGlobal();
		
		if (dataSourceInfo.type === 'workspace') {
			dataSourceStatusBarItem.text = '$(file-directory) WS';
			dataSourceStatusBarItem.tooltip = `工作空间引用数据源: ${dataSourceInfo.path}`;
		} else {
			dataSourceStatusBarItem.text = isForcedGlobal ? '$(file-directory) GLO (强制)' : '$(file-directory) GLO';
			dataSourceStatusBarItem.tooltip = `全局引用数据源: ${dataSourceInfo.path}${isForcedGlobal ? ' (强制使用)' : ''}`;
		}
		
		dataSourceStatusBarItem.show();
	};
	
	// 初始化状态栏
	updateDataSourceStatusBar();

	// 创建视图提供器
	const webviewViewProvider = new FileRefTagsViewProvider(context.extensionUri, dataManager);
	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider('file-ref-tags.list-view', webviewViewProvider)
	);

	// 注册处理URI的逻辑
	const handleUri = async (uri: vscode.Uri) => {
		try {
			// 解析URL查询参数
			const query = new URLSearchParams(uri.query);
			const filePath = query.get('filePath');
			const snippet = query.get('snippet');

			// 确保至少有一个参数
			if (!filePath && !snippet) {
				vscode.window.showErrorMessage('URL缺少必要参数：filePath或snippet');
				return;
			}

			// 解码参数
			const decodedFilePath = filePath ?? undefined;
			const decodedSnippet = snippet ?? undefined;

			// 根据参数组合决定跳转模式
			if (decodedFilePath && decodedSnippet) {
				// 模式1：file-snippet，跳转到文件并搜索代码片段
				await jumpToFileAndSnippet(decodedFilePath, decodedSnippet);
			} else if (decodedFilePath) {
				// 模式2：file，直接跳转到文件
				await jumpToFile(decodedFilePath);
			} else if (decodedSnippet) {
				// 模式3：global-snippet，全局搜索代码片段
				await jumpToGlobalSnippet(decodedSnippet);
			}
		} catch (error) {
			console.error('Failed to handle URI:', error);
			vscode.window.showErrorMessage(`处理URL失败：${error instanceof Error ? error.message : String(error)}`);
		}
	};

	// 跳转到文件
	const jumpToFile = async (filePath: string) => {
		try {
			let fileUri: vscode.Uri;

			// 检查是否为绝对路径
			if (path.isAbsolute(filePath)) {
				fileUri = vscode.Uri.file(filePath);
			} else {
				// 相对路径或仅文件名，在工作区中查找
				const workspaceFolders = vscode.workspace.workspaceFolders;
				if (!workspaceFolders || workspaceFolders.length === 0) {
					vscode.window.showErrorMessage('未打开工作区，无法使用相对路径或仅文件名');
					return;
				}

				// 查找匹配的文件
				const matches: vscode.Uri[] = [];
				for (const folder of workspaceFolders) {
					// 直接匹配文件名
					const files = await vscode.workspace.findFiles(`**/${filePath.replace(/\\/g, '/').replace(/\$/g, '\\$')}`, '**/node_modules/**');
					matches.push(...files);
				}

				if (matches.length === 0) {
					vscode.window.showErrorMessage(`未找到文件：${filePath}`);
					return;
				} else if (matches.length > 1) {
					vscode.window.showWarningMessage(`找到多个匹配文件，将打开第一个：${filePath}`);
				}

				fileUri = matches[0];
			}

			await vscode.window.showTextDocument(fileUri);
		} catch (error) {
			console.error('Failed to jump to file:', error);
			vscode.window.showErrorMessage(`跳转到文件失败：${error instanceof Error ? error.message : String(error)}`);
		}
	};

	// 跳转到文件并搜索代码片段
	const jumpToFileAndSnippet = async (filePath: string, snippet: string) => {
		try {
			let fileUri: vscode.Uri;

			// 检查是否为绝对路径
			if (path.isAbsolute(filePath)) {
				fileUri = vscode.Uri.file(filePath);
			} else {
				// 相对路径或仅文件名，在工作区中查找
				const workspaceFolders = vscode.workspace.workspaceFolders;
				if (!workspaceFolders || workspaceFolders.length === 0) {
					vscode.window.showErrorMessage('未打开工作区，无法使用相对路径或仅文件名');
					return;
				}

				// 查找匹配的文件，并结合代码片段筛选
				const matches: vscode.Uri[] = [];
				for (const folder of workspaceFolders) {
					// 直接匹配文件名
					const files = await vscode.workspace.findFiles(`**/${filePath.replace(/\\/g, '/').replace(/\$/g, '\\$')}`, '**/node_modules/**');
					matches.push(...files);
				}

				if (matches.length === 0) {
					vscode.window.showErrorMessage(`未找到文件：${filePath}`);
					return;
				}

				// 如果有多个匹配文件，结合代码片段筛选
				let targetFileUri: vscode.Uri | undefined;
				if (matches.length === 1) {
					targetFileUri = matches[0];
				} else {
					vscode.window.showInformationMessage(`找到${matches.length}个匹配文件，正在结合代码片段筛选...`);

					// 遍历每个匹配文件，查找包含代码片段的文件
					for (const match of matches) {
						try {
							const doc = await vscode.workspace.openTextDocument(match);
							const text = doc.getText();
							if (text.includes(snippet)) {
								targetFileUri = match;
								break;
							}
						} catch (error) {
							console.error(`无法打开文件：${match.fsPath}`, error);
							continue;
						}
					}

					if (!targetFileUri) {
						vscode.window.showErrorMessage(`找到${matches.length}个匹配文件，但没有包含指定代码片段的文件：${filePath}`);
						return;
					}

					vscode.window.showInformationMessage(`已筛选出包含代码片段的文件：${path.basename(targetFileUri.fsPath)}`);
				}

				fileUri = targetFileUri!;
			}

			const textEditor = await vscode.window.showTextDocument(fileUri);
			const doc = textEditor.document;
			// 搜索代码片段
			const text = doc.getText();
			const index = text.indexOf(snippet);
			if (index !== -1) {
				const startPosition = doc.positionAt(index);
				const endPosition = doc.positionAt(index + snippet.length);
				const range = new vscode.Range(startPosition, endPosition);
				await vscode.window.showTextDocument(fileUri, { selection: range });
				// 确保选中的内容可见
				await textEditor.revealRange(range, vscode.TextEditorRevealType.InCenter);
			} else {
				vscode.window.showWarningMessage(`文件中未找到指定代码片段：${fileUri.fsPath}`);
			}
		} catch (error) {
			console.error('Failed to jump to file and snippet:', error);
			vscode.window.showErrorMessage(`跳转到文件并搜索代码片段失败：${error instanceof Error ? error.message : String(error)}`);
		}
	};

	// 全局搜索并跳转到代码片段
	const jumpToGlobalSnippet = async (snippet: string) => {
		if (!snippet) {
			vscode.window.showErrorMessage('代码片段不能为空');
			return;
		}
		
		try {
			// 先获取当前工作区的所有文件
			const files = await vscode.workspace.findFiles('**/*', '**/node_modules/**', 10000);
			console.log('搜索文件数量:', files.length);

			let matchCount = 0;
			let matchFile: vscode.Uri | undefined;
			let matchStartPosition: vscode.Position | undefined;
			let matchEndPosition: vscode.Position | undefined;

			// 遍历文件，查找包含代码片段的文件
			for (const file of files) {
				try {
					const doc = await vscode.workspace.openTextDocument(file);
					const text = doc.getText();
					const index = text.indexOf(snippet);
					if (index !== -1) {
						matchCount++;
						matchFile = file;
						matchStartPosition = doc.positionAt(index);
						matchEndPosition = doc.positionAt(index + snippet.length);
						// 如果超过1个匹配，就可以提前结束
						if (matchCount > 1) {
							break;
						}
					}
				} catch (error) {
					// 忽略无法打开的文件
					console.error('无法打开文件:', file.fsPath, error);
					continue;
				}
			}

			console.log('匹配数量:', matchCount);

			if (matchCount === 1 && matchFile && matchStartPosition && matchEndPosition) {
				const textEditor = await vscode.window.showTextDocument(matchFile);
				const range = new vscode.Range(matchStartPosition, matchEndPosition);
				await vscode.window.showTextDocument(matchFile, { selection: range });
				// 确保选中的内容可见
				await textEditor.revealRange(range, vscode.TextEditorRevealType.InCenter);
			} else if (matchCount === 0) {
				vscode.window.showWarningMessage('未找到匹配的代码片段');
			} else {
				vscode.window.showWarningMessage('代码片段已不是全局唯一');
			}
		} catch (error) {
			console.error('Global search failed:', error);
			vscode.window.showErrorMessage(`全局搜索失败：${error instanceof Error ? error.message : String(error)}`);
		}
	};

	// 监听URI激活事件
	context.subscriptions.push(vscode.window.registerUriHandler({
		handleUri: handleUri
	}));

	// The command has been defined in the package.json file
	// Now provide the implementation of the command with registerCommand
	// The commandId parameter must match the command field in package.json
	const disposable = vscode.commands.registerCommand('file-ref-tags.helloWorld', () => {
		// The code you place here will be executed every time your command is executed
		// Display a message box to the user
		vscode.window.showInformationMessage('Hello World from file-ref-tags!');
	});

	context.subscriptions.push(disposable);

	// 注册添加当前文件到面板的命令
	const addCurrentFileDisposable = vscode.commands.registerCommand('file-ref-tags.addCurrentFile', async () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			vscode.window.showErrorMessage('没有打开的文件');
			return;
		}

		const document = editor.document;
		const filePath = document.uri.fsPath;
		const fileName = path.basename(filePath);

		// 创建引用项
		dataManager.addReference({
			type: 'file',
			title: fileName,
			filePath: filePath
		});

		// 通知webview更新
		webviewViewProvider.notifyUpdate();
		vscode.window.showInformationMessage('已添加当前文件到面板');
	});

	context.subscriptions.push(addCurrentFileDisposable);

	// 注册添加当前文件+选中片段到面板的命令
	const addFileAndSnippetDisposable = vscode.commands.registerCommand('file-ref-tags.addFileAndSnippet', async () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			vscode.window.showErrorMessage('没有打开的文件');
			return;
		}

		const selection = editor.selection;
		if (selection.isEmpty) {
			vscode.window.showErrorMessage('请先选中代码片段');
			return;
		}

		const document = editor.document;
		const filePath = document.uri.fsPath;
		const snippet = document.getText(selection);

		// 截取代码片段作为标题（最多50个字符）
		const snippetPreview = snippet.substring(0, 50) + (snippet.length > 50 ? '...' : '');
		const fileName = path.basename(filePath);
		const title = `${fileName}: ${snippetPreview}`;

		// 创建引用项
		dataManager.addReference({
			type: 'file-snippet',
			title: title,
			filePath: filePath,
			snippet: snippet
		});

		// 通知webview更新
		webviewViewProvider.notifyUpdate();
		vscode.window.showInformationMessage('已添加当前文件+选中片段到面板');
	});

	context.subscriptions.push(addFileAndSnippetDisposable);

	// 注册添加当前选中的全局唯一片段到面板的命令
	const addGlobalUniqueSnippetDisposable = vscode.commands.registerCommand('file-ref-tags.addGlobalUniqueSnippet', async () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			vscode.window.showErrorMessage('没有打开的文件');
			return;
		}

		const selection = editor.selection;
		if (selection.isEmpty) {
			vscode.window.showErrorMessage('请先选中代码片段');
			return;
		}

		const document = editor.document;
		const filePath = document.uri.fsPath;
		const snippet = editor.document.getText(selection);

		// 截取代码片段作为标题（最多50个字符）
		const title = snippet.substring(0, 50) + (snippet.length > 50 ? '...' : '');

		// 直接创建引用项，不进行全局搜索，但记录当前文件路径
		const newReference = dataManager.addReference({
			type: 'global-snippet',
			title: title,
			snippet: snippet,
			targetFilePath: filePath  // 记录当前文件路径
		});

		// 通知webview更新
		webviewViewProvider.notifyUpdate();
		vscode.window.showInformationMessage('已添加当前选中的全局唯一片段到面板');
	});

	context.subscriptions.push(addGlobalUniqueSnippetDisposable);

	// 注册添加用户注释到面板的命令
	const addCommentDisposable = vscode.commands.registerCommand('file-ref-tags.addComment', async () => {
		// 显示输入框，让用户输入注释
		const comment = await vscode.window.showInputBox({
			prompt: '请输入注释内容',
			placeHolder: '例如：重要的API函数',
			validateInput: (value) => {
				if (!value || value.trim().length === 0) {
					return '注释内容不能为空';
				}
				return null;
			}
		});

		if (comment) {
			// 创建引用项
			dataManager.addReference({
				type: 'comment',
				title: comment.trim()
			});

			// 通知webview更新
			webviewViewProvider.notifyUpdate();
			vscode.window.showInformationMessage('已添加用户注释到面板');
		}
	});

	context.subscriptions.push(addCommentDisposable);

	// 注册创建工作空间 references.json 文件的命令
	const createWorkspaceReferencesDisposable = vscode.commands.registerCommand('file-ref-tags.createWorkspaceReferences', async () => {
		const options = [
			{ label: '在工作区根目录创建', value: false },
			{ label: '在 .vscode 目录创建', value: true }
		];
		
		const selectedOption = await vscode.window.showQuickPick(options, {
			placeHolder: '选择创建位置'
		});
		
		if (!selectedOption) {
			return;
		}
		
		const workspaceReferencesPath = dataManager.createWorkspaceReferences(selectedOption.value);
		
		if (workspaceReferencesPath) {
			vscode.window.showInformationMessage(`已创建工作空间引用文件: ${workspaceReferencesPath}`);
			// 通知webview更新
			webviewViewProvider.notifyUpdate();
		}
	});

	context.subscriptions.push(createWorkspaceReferencesDisposable);

	// 注册刷新数据源命令
	const refreshDataSourceDisposable = vscode.commands.registerCommand('file-ref-tags.refreshDataSource', async () => {
		// 刷新数据源
		dataManager.refreshDataSource();
		
		// 获取当前数据源信息
		const dataSourceInfo = dataManager.getDataSourceType();
		
		// 显示当前使用的数据源
		const message = dataSourceInfo.type === 'workspace' 
			? `已刷新，当前使用工作空间数据源: ${dataSourceInfo.path}`
			: `已刷新，当前使用全局数据源: ${dataSourceInfo.path}`;
			
		vscode.window.showInformationMessage(message);
		
		// 更新状态栏
		updateDataSourceStatusBar();
		
		// 通知webview更新
		webviewViewProvider.notifyUpdate();
	});

	context.subscriptions.push(refreshDataSourceDisposable);

	// 注册切换数据源命令
	const switchDataSourceDisposable = vscode.commands.registerCommand('file-ref-tags.switchDataSource', async () => {
		const currentDataSource = dataManager.getDataSourceType();
		const isForcedGlobal = dataManager.isForceUsingGlobal();
		
		// 创建选项
		const options = [];
		
		// 如果当前是工作空间，添加切换到全局的选项
		if (currentDataSource.type === 'workspace') {
			options.push({
				label: '切换到全局数据源',
				description: '使用全局存储的引用数据',
				value: 'global'
			});
		}
		
		// 如果当前是全局，添加切换到工作空间的选项（仅当工作空间有 references.json 时）
		if (currentDataSource.type === 'global') {
			const workspaceStoragePath = dataManager.getWorkspaceStoragePath();
			if (workspaceStoragePath) {
				options.push({
					label: '切换到工作空间数据源',
					description: '使用工作空间的引用数据',
					value: 'workspace'
				});
			}
		}
		
		// 如果当前是强制全局，添加取消强制全局的选项（仅当工作空间有 references.json 时）
		if (isForcedGlobal) {
			const workspaceStoragePath = dataManager.getWorkspaceStoragePath();
			if (workspaceStoragePath) {
				options.push({
					label: '取消强制全局，使用工作空间数据源',
					description: '优先使用工作空间的引用数据',
					value: 'workspace'
				});
			}
		}
		
		// 如果没有选项，显示消息
		if (options.length === 0) {
			vscode.window.showInformationMessage('当前没有可切换的数据源');
			return;
		}
		
		// 显示选择对话框
		const selectedOption = await vscode.window.showQuickPick(options, {
			placeHolder: `当前数据源: ${currentDataSource.type === 'workspace' ? '工作空间' : '全局'} (${currentDataSource.path})`
		});
		
		if (!selectedOption) {
			return;
		}
		
		// 切换数据源
		const useGlobal = selectedOption.value === 'global';
		const result = dataManager.switchDataSource(useGlobal);
		
		// 显示结果
		if (result.success) {
			vscode.window.showInformationMessage(result.message);
			// 更新状态栏
			updateDataSourceStatusBar();
			// 通知webview更新
			webviewViewProvider.notifyUpdate();
		} else {
			vscode.window.showWarningMessage(result.message);
		}
	});

	context.subscriptions.push(switchDataSourceDisposable);

	// 辅助函数：生成 vscode:// 链接
	const generateVscodeLink = (filePath?: string, snippet?: string): string => {
		const scheme = vscode.env.uriScheme || 'vscode';
		const baseUrl = `${scheme}://lirentech.file-ref-tags`;
		const params = new URLSearchParams();

		if (filePath) {
			params.append('filePath', filePath);
		}
		if (snippet) {
			params.append('snippet', snippet);
		}

		const queryString = params.toString();
		return queryString ? `${baseUrl}?${queryString}` : baseUrl;
	};

	// 辅助函数：获取相对于工作区的路径
	const getWorkspaceRelativePath = (filePath: string): string | undefined => {
		const workspaceFolders = vscode.workspace.workspaceFolders;
		if (!workspaceFolders || workspaceFolders.length === 0) {
			return undefined;
		}

		// 查找匹配的工作区文件夹
		for (const folder of workspaceFolders) {
			const folderPath = folder.uri.fsPath;
			if (filePath.startsWith(folderPath)) {
				// 获取相对于工作区的路径
				const relativePath = path.relative(folderPath, filePath);
				return relativePath;
			}
		}

		return undefined;
	};

	// 辅助函数：检查代码片段在当前文件中的唯一性
	const checkSnippetUniquenessInFile = (document: vscode.TextDocument, snippet: string): { isUnique: boolean; count: number } => {
		const text = document.getText();
		// 使用 indexOf 查找所有匹配的片段（不重叠）
		let count = 0;
		let index = 0;
		while (index !== -1) {
			index = text.indexOf(snippet, index);
			if (index !== -1) {
				count++;
				index += snippet.length; // 移动到下一个可能的位置（不重叠）
			}
		}
		return {
			isUnique: count === 1,
			count: count
		};
	};

	// 注册复制链接（仅代码片段）的命令
	const copyLinkSnippetOnlyDisposable = vscode.commands.registerCommand('file-ref-tags.copyLinkSnippetOnly', async () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			vscode.window.showErrorMessage('没有打开的文件');
			return;
		}

		const selection = editor.selection;
		if (selection.isEmpty) {
			vscode.window.showErrorMessage('请先选中代码片段');
			return;
		}

		const document = editor.document;
		const snippet = document.getText(selection);
		
		// 检查代码片段在当前文件中的唯一性
		const uniqueness = checkSnippetUniquenessInFile(document, snippet);
		if (!uniqueness.isUnique) {
			vscode.window.showWarningMessage(`警告：当前文件中存在 ${uniqueness.count} 个相同的代码片段，链接可能无法准确定位`);
		}

		const link = generateVscodeLink(undefined, snippet);

		await vscode.env.clipboard.writeText(link);
		vscode.window.showInformationMessage('链接已复制到剪贴板');
	});

	context.subscriptions.push(copyLinkSnippetOnlyDisposable);

	// 注册复制链接（仅文件名）的命令
	const copyLinkFileNameOnlyDisposable = vscode.commands.registerCommand('file-ref-tags.copyLinkFileNameOnly', async () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			vscode.window.showErrorMessage('没有打开的文件');
			return;
		}

		const document = editor.document;
		const filePath = document.uri.fsPath;
		const fileName = path.basename(filePath);
		const link = generateVscodeLink(fileName, undefined);

		await vscode.env.clipboard.writeText(link);
		vscode.window.showInformationMessage('链接已复制到剪贴板');
	});

	context.subscriptions.push(copyLinkFileNameOnlyDisposable);

	// 注册复制链接（文件名+代码片段）的命令
	const copyLinkFileNameAndSnippetDisposable = vscode.commands.registerCommand('file-ref-tags.copyLinkFileNameAndSnippet', async () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			vscode.window.showErrorMessage('没有打开的文件');
			return;
		}

		const selection = editor.selection;
		if (selection.isEmpty) {
			vscode.window.showErrorMessage('请先选中代码片段');
			return;
		}

		const document = editor.document;
		const filePath = document.uri.fsPath;
		const fileName = path.basename(filePath);
		const snippet = document.getText(selection);

		// 检查代码片段在当前文件中的唯一性
		const uniqueness = checkSnippetUniquenessInFile(document, snippet);
		if (!uniqueness.isUnique) {
			vscode.window.showWarningMessage(`警告：当前文件中存在 ${uniqueness.count} 个相同的代码片段，链接可能无法准确定位`);
		}

		const link = generateVscodeLink(fileName, snippet);

		await vscode.env.clipboard.writeText(link);
		vscode.window.showInformationMessage('链接已复制到剪贴板');
	});

	context.subscriptions.push(copyLinkFileNameAndSnippetDisposable);

	// 注册复制链接（父级文件夹+文件名+代码片段）的命令
	const copyLinkParentDirAndSnippetDisposable = vscode.commands.registerCommand('file-ref-tags.copyLinkParentDirAndSnippet', async () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			vscode.window.showErrorMessage('没有打开的文件');
			return;
		}

		const selection = editor.selection;
		if (selection.isEmpty) {
			vscode.window.showErrorMessage('请先选中代码片段');
			return;
		}

		const document = editor.document;
		const filePath = document.uri.fsPath;
		const dirName = path.basename(path.dirname(filePath));
		const fileName = path.basename(filePath);
		const parentDirAndFileName = `${dirName}/${fileName}`;
		const snippet = document.getText(selection);

		// 检查代码片段在当前文件中的唯一性
		const uniqueness = checkSnippetUniquenessInFile(document, snippet);
		if (!uniqueness.isUnique) {
			vscode.window.showWarningMessage(`警告：当前文件中存在 ${uniqueness.count} 个相同的代码片段，链接可能无法准确定位`);
		}

		const link = generateVscodeLink(parentDirAndFileName, snippet);

		await vscode.env.clipboard.writeText(link);
		vscode.window.showInformationMessage('链接已复制到剪贴板');
	});

	context.subscriptions.push(copyLinkParentDirAndSnippetDisposable);

	// 注册复制链接（项目级路径+代码片段）的命令
	const copyLinkWorkspacePathAndSnippetDisposable = vscode.commands.registerCommand('file-ref-tags.copyLinkWorkspacePathAndSnippet', async () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			vscode.window.showErrorMessage('没有打开的文件');
			return;
		}

		const selection = editor.selection;
		if (selection.isEmpty) {
			vscode.window.showErrorMessage('请先选中代码片段');
			return;
		}

		const document = editor.document;
		const filePath = document.uri.fsPath;
		const workspaceRelativePath = getWorkspaceRelativePath(filePath);

		if (!workspaceRelativePath) {
			vscode.window.showErrorMessage('无法获取项目级路径，请确保文件在工作区内');
			return;
		}

		const snippet = document.getText(selection);

		// 检查代码片段在当前文件中的唯一性
		const uniqueness = checkSnippetUniquenessInFile(document, snippet);
		if (!uniqueness.isUnique) {
			vscode.window.showWarningMessage(`警告：当前文件中存在 ${uniqueness.count} 个相同的代码片段，链接可能无法准确定位`);
		}

		// 将路径分隔符统一为正斜杠（URL友好）
		const normalizedPath = workspaceRelativePath.replace(/\\/g, '/');
		const link = generateVscodeLink(normalizedPath, snippet);

		await vscode.env.clipboard.writeText(link);
		vscode.window.showInformationMessage('链接已复制到剪贴板');
	});

	context.subscriptions.push(copyLinkWorkspacePathAndSnippetDisposable);
}

// This method is called when your extension is deactivated
export function deactivate() { }
