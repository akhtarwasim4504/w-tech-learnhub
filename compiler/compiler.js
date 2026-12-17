(function () {
  const onlineCourses = new Set(['python', 'java', 'php', 'c', 'cpp', 'csharp', 'django', 'backend']);
  const names = {
    html: 'HTML', css: 'CSS', javascript: 'JavaScript', python: 'Python',
    java: 'Java', php: 'PHP', c: 'C', cpp: 'C++', csharp: 'C#',
    excel: 'Excel', django: 'Django / Python', backend: 'Backend Development',
    'advanced-web': 'Advanced Web Development'
  };

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function tokenSpan(type, value) {
    return `<span class="compiler-token-${type}">${escapeHtml(value)}</span>`;
  }

  function highlightHtml(code) {
    let output = '';
    let position = 0;
    const pattern = /<!--[\s\S]*?-->|<!doctype\s+html(?:\s[^>]*)?>|<\/?[A-Za-z][^>]*>/gi;
    let match;
    while ((match = pattern.exec(code))) {
      output += escapeHtml(code.slice(position, match.index));
      const token = match[0];
      if (token.startsWith('<!--')) {
        output += tokenSpan('comment', token);
      } else if (/^<!doctype/i.test(token)) {
        output += tokenSpan('atrule', token);
      } else {
        const tag = token.match(/^(<\/?)([A-Za-z][\w:-]*)([\s\S]*)(\/?>)$/);
        if (!tag) {
          output += escapeHtml(token);
        } else {
          output += escapeHtml(tag[1]) + tokenSpan('tag', tag[2]);
          const rest = tag[3].replace(/([\w:-]+)(\s*=\s*)("[^"]*"|'[^']*'|[^\s>]+)/g,
            (_, name, equals, value) => tokenSpan('attr', name) + escapeHtml(equals) + tokenSpan('string', value));
          output += rest + escapeHtml(tag[4]);
        }
      }
      position = match.index + token.length;
    }
    return output + escapeHtml(code.slice(position));
  }

  function highlightCss(code) {
    let output = '';
    const parts = code.split(/(\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g);
    for (const part of parts) {
      if (!part) continue;
      if (part.startsWith('/*')) {
        output += tokenSpan('comment', part);
      } else if (/^["']/.test(part)) {
        output += tokenSpan('string', part);
      } else {
        let segment = escapeHtml(part);
        segment = segment.replace(/(@[\w-]+)/g, match => tokenSpan('atrule', match));
        segment = segment.replace(/([.#]?[A-Za-z][\w-]*)(\s*\{)/g, (_, selector, brace) =>
          tokenSpan('selector', selector) + escapeHtml(brace));
        segment = segment.replace(/([\w-]+)(\s*:)(?!:)/g, (_, property, colon) =>
          tokenSpan('property', property) + escapeHtml(colon));
        segment = segment.replace(/#[0-9a-fA-F]{3,8}\b/g, match => tokenSpan('number', match));
        segment = segment.replace(/\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms)?\b/g,
          match => tokenSpan('number', match));
        output += segment;
      }
    }
    return output;
  }

  function highlightCode(code, course) {
    if (course === 'html') return highlightHtml(code);
    if (course === 'css') return highlightCss(code);

    const keywordSets = {
      javascript: /\b(?:async|await|break|case|catch|class|const|continue|default|delete|else|export|extends|for|from|function|if|import|in|instanceof|let|new|of|return|super|switch|this|throw|try|typeof|var|while|yield)\b/g,
      python: /\b(?:and|as|assert|async|await|break|class|continue|def|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|None|nonlocal|not|or|pass|raise|return|True|try|while|with|yield)\b/g,
      java: /\b(?:abstract|boolean|break|byte|case|catch|char|class|continue|default|do|double|else|enum|extends|final|finally|float|for|if|implements|import|instanceof|int|interface|long|new|package|private|protected|public|return|short|static|super|switch|this|throw|throws|try|void|volatile|while)\b/g,
      c: /\b(?:auto|break|case|char|const|continue|default|do|double|else|enum|extern|float|for|goto|if|int|long|return|short|signed|sizeof|static|struct|switch|typedef|union|unsigned|void|volatile|while)\b/g,
      cpp: /\b(?:alignas|auto|bool|break|case|catch|char|class|const|constexpr|continue|default|delete|do|double|else|enum|explicit|for|friend|if|inline|int|long|namespace|new|nullptr|operator|private|protected|public|return|short|signed|sizeof|static|struct|switch|template|this|throw|true|try|typedef|typename|union|unsigned|using|virtual|void|volatile|while)\b/g,
      php: /\b(?:abstract|and|array|as|break|case|catch|class|clone|const|continue|declare|default|echo|else|elseif|extends|final|finally|for|foreach|function|global|if|implements|include|instanceof|interface|isset|namespace|new|null|private|protected|public|require|return|static|switch|throw|trait|try|unset|use|var|while|xor|yield)\b/g,
      csharp: /\b(?:abstract|as|base|bool|break|byte|case|catch|char|class|const|continue|decimal|default|delegate|do|double|else|enum|event|explicit|extern|false|finally|fixed|float|for|foreach|goto|if|implicit|in|int|interface|internal|is|lock|long|namespace|new|null|object|operator|out|override|params|private|protected|public|readonly|ref|return|sbyte|sealed|short|sizeof|static|string|struct|switch|this|throw|true|try|typeof|uint|ulong|unsafe|ushort|using|virtual|void|volatile|async|await)\b/g
    };
    const language = course === 'django' ? 'python' : course === 'backend' ? 'javascript' : (keywordSets[course] ? course : 'javascript');
    const keywords = keywordSets[language];
    const parts = code.split(/(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#(?:[^\n]*)|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)/g);
    let output = '';
    for (const part of parts) {
      if (!part) continue;
      if (/^(\/\/|\/\*|#)/.test(part)) {
        output += tokenSpan('comment', part);
      } else if (/^['"`]/.test(part)) {
        output += tokenSpan('string', part);
      } else {
        keywords.lastIndex = 0;
        let position = 0;
        const pattern = new RegExp(keywords.source + '|\\b\\d+(?:\\.\\d+)?\\b|\\b([A-Za-z_$][\\w$]*)\\s*(?=\\()', keywords.flags);
        let match;
        while ((match = pattern.exec(part))) {
          output += escapeHtml(part.slice(position, match.index));
          const type = /^\d/.test(match[0]) ? 'number' : keywords.test(match[0]) ? 'keyword' : 'function';
          output += tokenSpan(type, match[0]);
          position = match.index + match[0].length;
        }
        output += escapeHtml(part.slice(position));
      }
    }
    return output;
  }

  function pageDoc(body, head = '') {
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + head + '</head><body>' + body + '</body></html>';
  }

  function getCourse() {
    const params = new URLSearchParams(location.search);
    return String(params.get('course') || document.documentElement.dataset.course || 'html').toLowerCase();
  }

  function getStarter(course) {
    const starters = {
      html: '<!doctype html>\n<html>\n  <body>\n    <h1>Hello, HTML!</h1>\n  </body>\n</html>',
      css: 'body {\n  font-family: sans-serif;\n  color: #17233a;\n}\n\nh1 {\n  color: #00a98a;\n}',
      javascript: 'const message = "Hello, JavaScript!";\nconsole.log(message);',
      python: 'print("Hello, Python!")',
      java: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello, Java!");\n  }\n}',
      php: '<?php\n echo "Hello, PHP!";',
      c: '#include <stdio.h>\n\nint main(void) {\n  printf("Hello, C!\\\\n");\n  return 0;\n}',
      cpp: '#include <iostream>\n\nint main() {\n  std::cout << "Hello, C++!" << std::endl;\n  return 0;\n}',
      csharp: 'using System;\n\nclass Program {\n  static void Main() {\n    Console.WriteLine("Hello, C#!");\n  }\n}',
      django: 'print("Hello, Django / Python!")',
      backend: 'console.log("Hello, Backend Development!")',
      excel: '=SUM(A1:A10)'
    };
    return starters[course] || '// Write your code here';
  }

  async function runOnline(course, code, frame, status) {
    if (status) status.textContent = 'Running online...';
    frame.srcdoc = pageDoc('<main style="font:14px system-ui;padding:18px;color:#dbeafe">The code is running in the online compiler...</main>');
    try {
      const apiBase = typeof WTECH_API_BASE === 'undefined'
        ? (location.hostname === 'akhtarwasim4504.github.io' ? 'https://w-tech-learnhub.onrender.com' : '')
        : WTECH_API_BASE;
      const apiUrl = `${apiBase}/api/run-code`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ course, language: course, code })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'The code could not run.');
      const failed = result.status !== '0';
      const sections = [
        ['Output', result.programOutput],
        ['Compiler Output', result.compilerOutput]
      ].map(([title, value]) => value ? `<section><h3>${escapeHtml(title)}</h3><pre>${escapeHtml(value)}</pre></section>` : '').join('');
      frame.srcdoc = pageDoc(
        `<main class="${failed ? 'runner-failed' : ''}" style="padding:18px;font:14px/1.55 system-ui"><h2 style="color:${failed ? '#ff9a9a' : '#4ee3c0'}">${failed ? 'Run failed' : 'Run complete'}</h2><p>${escapeHtml(result.language)} · ${escapeHtml(result.compiler)}</p>${sections}</main>`
      );
      if (status) status.textContent = failed ? 'Run failed' : 'Run complete';
    } catch (error) {
      frame.srcdoc = pageDoc(`<main style="padding:18px;font:14px/1.5 system-ui;color:#b91c1c"><h3>Code Error</h3><pre style="white-space:pre-wrap">${escapeHtml(error.message || 'Could not connect to the compiler.')}</pre></main>`);
      if (status) status.textContent = 'Run failed';
    }
  }

  async function run(options) {
    const course = String(options.course || getCourse()).toLowerCase();
    const code = String(options.code || '');
    const frame = options.frame;
    const status = options.status;
    if (!frame) return;
    frame.setAttribute('sandbox', 'allow-scripts');
    const cmakeReference = course === 'cpp' && /^\s*cmake_minimum_required\s*\(/m.test(code);
    const compilerFlagsReference = course === 'cpp' && /^\s*-fsanitize\b/m.test(code);
    if (options.runMode === 'source' || cmakeReference || compilerFlagsReference) {
      const defaultNote = cmakeReference
        ? 'CMake build configuration needs a project build environment, so this snippet is shown as reference instead of compiled as C++.'
        : compilerFlagsReference
          ? 'Sanitizer options are compiler flags, not C++ source code, so this snippet is shown as reference instead of compiled.'
          : 'This lesson is a reference example and is not executable.';
      frame.srcdoc = pageDoc(`<main style="font:15px/1.5 system-ui;padding:16px"><h2>${escapeHtml(names[course] || course)} Reference Example</h2><p>${escapeHtml(options.runnerNote || defaultNote)}</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere;background:#111827;color:#e5e7eb;padding:14px;border-radius:8px">${escapeHtml(code)}</pre></main>`);
      if (status) status.textContent = 'Reference example';
      return;
    }

    if (onlineCourses.has(course)) {
      await runOnline(course, code, frame, status);
      return;
    }

    if (course === 'html' || course === 'advanced-web') {
      frame.srcdoc = code;
    } else if (course === 'css') {
      frame.srcdoc = pageDoc(
        '<main class="preview"><h1>CSS Preview</h1><p>Edit the CSS and run it again.</p><button>Example button</button></main>',
        '<style>body{font:16px system-ui;padding:20px}button{padding:8px 14px}' + code.replace(/<\/style/gi, '<\\/style') + '</style>'
      );
    } else if (course === 'javascript') {
      const source = JSON.stringify(code).replace(/<\/script/gi, '<\\/script');
      const bootstrap = `const output=document.getElementById('__wtech_console');const write=(type,args)=>{output.textContent+=type+': '+args.map(String).join(' ')+'\\n'};console.log=(...args)=>write('LOG',args);console.warn=(...args)=>write('WARN',args);console.error=(...args)=>write('ERROR',args);const runner=document.createElement('script');runner.textContent=${source};document.body.appendChild(runner);`;
      frame.srcdoc = pageDoc('<main style="font:16px system-ui;padding:16px"><h2>JavaScript Preview</h2><pre id="__wtech_console" style="padding:12px;background:#111827;color:#dbeafe;white-space:pre-wrap"></pre></main><script>' + bootstrap + '<\\/script>');
    } else {
      frame.srcdoc = pageDoc(`<main style="font:15px/1.5 system-ui;padding:16px"><h2>${escapeHtml(names[course] || course)} Editor</h2><p>Use the online compiler for executable languages. This preview shows your source code.</p><pre style="white-space:pre-wrap;background:#111827;color:#e5e7eb;padding:14px;border-radius:8px">${escapeHtml(code)}</pre></main>`);
    }
    if (status) status.textContent = 'Run complete';
  }

  window.WTechCompiler = { run, getCourse, getStarter, names, onlineCourses };

  function setupStandaloneCompiler() {
    if (!document.body.classList.contains('compiler-page')) return;
    const editor = document.getElementById('compilerCode');
    const frame = document.getElementById('compilerFrame');
    const select = document.getElementById('compilerLanguage');
    const status = document.getElementById('compilerStatus');
    if (!editor || !frame || !select) return;

    const syntaxRoot = editor.parentElement;
    const gutter = document.createElement('pre');
    gutter.className = 'compiler-gutter';
    const highlight = document.createElement('pre');
    highlight.className = 'compiler-highlight';
    if (syntaxRoot) {
      syntaxRoot.insertBefore(gutter, editor);
      syntaxRoot.insertBefore(highlight, editor);
    }

    let gutterLineCount = 0;
    function renderSyntax() {
      const course = select.value;
      highlight.innerHTML = highlightCode(editor.value, course) + (editor.value.endsWith('\n') ? '\n ' : '');
      const lineCount = Math.max(1, editor.value.split('\n').length);
      if (lineCount !== gutterLineCount) {
        gutter.textContent = Array.from({ length: lineCount }, (_, index) => index + 1).join('\n');
        gutterLineCount = lineCount;
      }
      highlight.scrollTop = editor.scrollTop;
      gutter.scrollTop = editor.scrollTop;
      highlight.style.transform = `translate3d(${-editor.scrollLeft}px,${-editor.scrollTop}px,0)`;
      gutter.style.transform = `translate3d(0,${-editor.scrollTop}px,0)`;
    }

    const params = new URLSearchParams(location.search);
    const requested = String(params.get('course') || getCourse()).toLowerCase();
    if (select.querySelector(`option[value="${CSS.escape(requested)}"]`)) {
      select.value = requested;
    }
    const draftKey = `wtech-compiler-draft:${select.value}`;
    editor.value = localStorage.getItem(draftKey) || getStarter(select.value);
    frame.srcdoc = pageDoc('<main style="font:14px system-ui;padding:18px;color:#64748b">Choose a course and press Run.</main>');

    select.addEventListener('change', () => {
      const nextKey = `wtech-compiler-draft:${select.value}`;
      editor.value = localStorage.getItem(nextKey) || getStarter(select.value);
      if (status) status.textContent = 'Ready';
      renderSyntax();
    });

    editor.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      event.preventDefault();
      const start = editor.selectionStart;
      const end = editor.selectionEnd;
      editor.setRangeText('  ', start, end, 'end');
    });

    editor.addEventListener('input', () => {
      localStorage.setItem(`wtech-compiler-draft:${select.value}`, editor.value);
      renderSyntax();
    });
    editor.addEventListener('scroll', renderSyntax, { passive: true });
    renderSyntax();

    document.getElementById('runCompilerCode')?.addEventListener('click', () => {
      run({ course: select.value, code: editor.value, frame, status });
    });
    document.getElementById('copyCompilerCode')?.addEventListener('click', async event => {
      await navigator.clipboard.writeText(editor.value).catch(() => {});
      const button = event.currentTarget;
      button.textContent = '✓ Copied';
      setTimeout(() => { button.textContent = '📋 Copy'; }, 1200);
    });
    document.getElementById('resetCompilerCode')?.addEventListener('click', () => {
      editor.value = getStarter(select.value);
      localStorage.removeItem(`wtech-compiler-draft:${select.value}`);
      if (status) status.textContent = 'Reset';
      renderSyntax();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setupStandaloneCompiler();
    });
  } else {
    setupStandaloneCompiler();
  }
})();
