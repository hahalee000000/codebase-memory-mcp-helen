// tree-sitter grammar for Helen — AI-native Agent programming language
// v0.2: Fixed std import, added assignment, fixed empty map

module.exports = grammar({
  name: 'helen',

  extras: $ => [
    /\s/,
    $.line_comment,
    $.block_comment,
  ],

  word: $ => $.identifier,

  conflicts: $ => [
    [$.call_expression, $.agent_parameter_list],
    [$._expression, $.parameter],
    [$.match_case, $.match_expr_case],
    [$.return_statement],
    [$.break_statement],
    [$.continue_statement],
    [$.throw_statement],
    [$.assert_statement],
    [$.if_expression, $.if_statement],
    [$.match_expression, $.match_statement],
    [$.import_statement],
    [$.llm_act_expression],
    [$.assignment_statement],
    [$.expression_statement, $.binary_expression],
    [$.expression_statement, $.assignment_statement],
    [$.expression_statement, $.unary_expression],
    [$.expression_statement, $.call_expression],
    [$.expression_statement, $.pipe_expression],
    [$.expression_statement, $.access_expression],
    [$.expression_statement, $.index_expression],
    [$.expression_statement, $.type_cast_expression],
    [$.expression_statement, $.if_expression],
    [$.expression_statement, $.match_expression],
    [$.expression_statement, $.match_expr_case],
    [$.generic_type, $.named_type],
    [$.generic_type, $._expression],
  ],

  supertypes: $ => [
    $._statement,
    $._expression,
    $._type,
    $._definition,
  ],

  rules: {
    source_file: $ => repeat($._statement),

    // ── Comments ──────────────────────────────────────────────────

    line_comment: $ => token(seq('//', /[^\n]*/)),

    block_comment: $ => token(seq(
      '/*',
      /[^*]*\*+/,
      repeat(/[^/*][^*]*\*+/),
      '/'
    )),

    // ── Identifiers (CJK support) ────────────────────────────────

    identifier: $ => /[A-Za-z_\p{L}\p{Nl}][A-Za-z0-9_\p{L}\p{Nl}\p{Mn}\p{Mc}\p{Nd}]*/,

    // ── Literals ─────────────────────────────────────────────────

    _literal: $ => choice(
      $.integer,
      $.float,
      $.string,
      $.template_string,
      $.true,
      $.false,
      $.null,
    ),

    integer: $ => token(choice(
      /[0-9][0-9_]*/,
      /0[xX][0-9a-fA-F][0-9a-fA-F_]*/,
      /0[bB][01][01_]*/,
      /0[oO][0-7][0-7_]*/,
    )),

    float: $ => token(/[0-9][0-9_]*\.[0-9][0-9_]*([eE][+-]?[0-9]+)?/),

    string: $ => token(seq(
      '"',
      repeat(choice(
        /[^"\\]/,
        /\\[nrt\\'"0abefv]/,
        /\\x[0-9a-fA-F]{1,2}/,
        /\\u[0-9a-fA-F]{4}/,
        /\\U[0-9a-fA-F]{8}/,
      )),
      '"',
    )),

    template_string: $ => seq(
      '"""',
      repeat(choice(
        $.template_text,
        $.template_interpolation,
      )),
      '"""',
    ),

    template_text: $ => /[^{"]+|"[^"]*"|\{[^{]/,

    template_interpolation: $ => seq('{{', $._expression, '}}'),

    true: $ => 'true',
    false: $ => 'false',
    null: $ => 'null',

    // ── Types ────────────────────────────────────────────────────

    _type: $ => choice(
      $.primitive_type,
      $.generic_type,
      $.optional_type,
      $.union_type,
      $.literal_type,
      $.protocol_type,
      $.agent_type,
      $.named_type,
    ),

    primitive_type: $ => choice('int', 'float', 'str', 'bool', 'void'),

    // Generic type: Name<T> or Name<K, V> (covers list<T>, map<K,V>, custom generics)
    generic_type: $ => seq(
      field('name', $.identifier),
      '<',
      commaSep1($._type),
      '>',
    ),

    optional_type: $ => prec(2, seq($._type, '?')),

    union_type: $ => prec.left(1, seq($._type, '|', $._type)),

    literal_type: $ => seq('Literal', '[', commaSep($._literal), ']'),

    protocol_type: $ => seq('Protocol', '[', commaSep($._type), ']'),

    agent_type: $ => seq('Agent', '[', commaSep($._type), ']'),

    named_type: $ => $.identifier,

    // ── Statements ───────────────────────────────────────────────

    _statement: $ => choice(
      $._definition,
      $.expression_statement,
      $.assignment_statement,
      $.shared_let_statement,
      $.if_statement,
      $.for_statement,
      $.while_statement,
      $.match_statement,
      $.return_statement,
      $.break_statement,
      $.continue_statement,
      $.throw_statement,
      $.try_statement,
      $.assert_statement,
      $.import_statement,
      $.alias_statement,
    ),

    expression_statement: $ => prec(1, $._expression),

    // ── Shared let: module-level shared variable ─────────────────

    shared_let_statement: $ => seq(
      'shared', 'let',
      field('name', $.identifier),
      optional(seq(':', field('type', $._type))),
      '=',
      field('value', $._expression),
    ),

    // ── Assignment: target = value ────────────────────────────────

    assignment_statement: $ => prec.right(-1, seq(
      field('target', $._assign_target),
      '=',
      field('value', $._expression),
    )),

    _assign_target: $ => choice(
      $.identifier,
      $.index_expression,
      $.access_expression,
    ),

    // ── Definitions ──────────────────────────────────────────────

    _definition: $ => choice(
      $.function_declaration,
      $.agent_declaration,
      $.variable_declaration,
      $.const_declaration,
      $.shared_store_declaration,
      $.protocol_declaration,
      $.impl_declaration,
      $.main_block,
      $.enum_declaration,
    ),

    // fn name(params): ret_type { body }
    function_declaration: $ => seq(
      'fn',
      field('name', $.identifier),
      optional($.parameter_list),
      optional(seq(':', field('return_type', $._type))),
      field('body', $.block),
    ),

    // agent Name(params) { declarations... }
    agent_declaration: $ => seq(
      repeat($.decorator),
      'agent',
      field('name', $.identifier),
      optional($.agent_parameter_list),
      field('body', $.agent_body),
    ),

    agent_parameter_list: $ => seq('(', commaSep($.agent_parameter), ')'),

    agent_parameter: $ => seq(
      field('name', $.identifier),
      optional(seq(':', field('type', $._type))),
      optional(seq('=', field('default', $._expression))),
    ),

    agent_body: $ => seq('{', repeat($.agent_member), '}'),

    agent_member: $ => choice(
      $.description_decl,
      $.model_decl,
      $.temperature_decl,
      $.max_turns_decl,
      $.max_tokens_decl,
      $.tools_decl,
      $.transcript_decl,
      $.thinking_mode_decl,
      $.reasoning_effort_decl,
      $.provider_decl,
      $.context_config,
      $.prompt_definition,
      $.functions_block,
      $.main_block,
      $.function_declaration,
      $.variable_declaration,
      $.const_declaration,
    ),

    description_decl: $ => seq('description', $.string),
    model_decl: $ => seq('model', $._expression),
    temperature_decl: $ => seq('temperature', $._expression),
    max_turns_decl: $ => seq('max-turns', $._expression),
    max_tokens_decl: $ => seq('max-tokens', $._expression),
    tools_decl: $ => seq('tools', '=', $._expression),
    transcript_decl: $ => seq('transcript', $.string),
    thinking_mode_decl: $ => seq('thinking-mode', $._expression),
    reasoning_effort_decl: $ => seq('reasoning-effort', $._expression),
    provider_decl: $ => seq('provider', $._expression),

    context_config: $ => seq(
      'context',
      '{',
      repeat(choice(
        seq('compression', $.string),
        seq('cache-aware', $._expression),
        seq('working-memory', $._expression),
        seq('working-memory-tokens', $._expression),
      )),
      '}',
    ),

    prompt_definition: $ => seq(
      'prompt',
      choice($.string, $.template_string),
    ),

    functions_block: $ => seq(
      'functions',
      '{',
      repeat($.function_declaration),
      '}',
    ),

    main_block: $ => seq(
      'main',
      $.block,
    ),

    // let name: type = value
    variable_declaration: $ => seq(
      'let',
      field('name', $.identifier),
      optional(seq(':', field('type', $._type))),
      '=',
      field('value', $._expression),
    ),

    // const name: type = value
    const_declaration: $ => seq(
      'const',
      field('name', $.identifier),
      optional(seq(':', field('type', $._type))),
      '=',
      field('value', $._expression),
    ),

    // shared store Name { fields, methods }
    shared_store_declaration: $ => seq(
      'shared', 'store',
      field('name', $.identifier),
      '{',
      repeat(choice(
        $.variable_declaration,
        $.const_declaration,
        $.function_declaration,
      )),
      '}',
    ),

    // protocol Name { fn signatures }
    protocol_declaration: $ => seq(
      'protocol',
      field('name', $.identifier),
      '{',
      repeat($.function_signature),
      '}',
    ),

    function_signature: $ => seq(
      'fn',
      field('name', $.identifier),
      optional($.parameter_list),
      optional(seq(':', $._type)),
    ),

    // impl Protocol for Type { fn implementations }
    impl_declaration: $ => seq(
      'impl',
      field('protocol', $.identifier),
      'for',
      field('type', $.identifier),
      '{',
      repeat($.function_declaration),
      '}',
    ),

    // enum Name { case A, case B }
    enum_declaration: $ => seq(
      'enum',
      field('name', $.identifier),
      '{',
      commaSep($.enum_case),
      '}',
    ),

    enum_case: $ => field('name', $.identifier),

    // Decorator: @open, @strict, @sandbox, @atomic
    decorator: $ => seq(
      '@',
      field('name', $.identifier),
    ),

    // ── Parameters ───────────────────────────────────────────────

    parameter_list: $ => seq('(', commaSep($.parameter), ')'),

    parameter: $ => seq(
      field('name', $.identifier),
      optional(seq(':', field('type', $._type))),
      optional(seq('=', field('default', $._expression))),
    ),

    // ── Arguments ────────────────────────────────────────────────

    argument_list: $ => seq('(', commaSep(choice($.named_argument, $._expression)), ')'),

    named_argument: $ => seq(
      field('name', $.identifier),
      '=',
      field('value', $._expression),
    ),

    // ── Block ────────────────────────────────────────────────────

    block: $ => seq('{', repeat($._statement), '}'),

    // ── Control Flow ─────────────────────────────────────────────

    if_statement: $ => seq(
      'if',
      field('condition', $._expression),
      field('consequence', $.block),
      optional(seq(
        'else',
        field('alternative', choice($.block, $.if_statement)),
      )),
    ),

    for_statement: $ => seq(
      'for',
      field('variable', $.identifier),
      'in',
      field('iterable', $._expression),
      field('body', $.block),
    ),

    while_statement: $ => seq(
      'while',
      field('condition', $._expression),
      field('body', $.block),
    ),

    match_statement: $ => seq(
      'match',
      field('value', $._expression),
      '{',
      repeat(choice($.match_case, $.match_default)),
      '}',
    ),

    match_case: $ => seq(
      'case',
      field('pattern', $._pattern),
      optional($.guard),
      field('body', $.block),
    ),

    match_default: $ => seq(
      'default',
      field('body', $.block),
    ),

    match_expression: $ => prec.right(seq(
      'match',
      field('value', $._expression),
      '{',
      repeat1(choice($.match_expr_case, $.match_default)),
      '}',
    )),

    match_expr_case: $ => prec(1, seq(
      'case',
      field('pattern', $._pattern),
      optional($.guard),
      '{',
      field('body', $._expression),
      '}',
    )),

    guard: $ => seq('if', $._expression),

    _pattern: $ => choice(
      $.literal_pattern,
      $.range_pattern,
      $.wildcard_pattern,
      $.variable_pattern,
      $.type_pattern,
    ),

    literal_pattern: $ => $._literal,
    range_pattern: $ => seq($._expression, '..', $._expression),
    wildcard_pattern: $ => '_',
    variable_pattern: $ => $.identifier,
    type_pattern: $ => seq($._type, $.identifier),

    // ── Jump Statements ──────────────────────────────────────────

    return_statement: $ => seq('return', optional($._expression)),
    break_statement: $ => 'break',
    continue_statement: $ => 'continue',
    throw_statement: $ => seq('throw', $._expression),

    // ── Try/Catch ────────────────────────────────────────────────

    try_statement: $ => seq(
      'try',
      field('body', $.block),
      repeat($.catch_clause),
      optional($.catch_all),
      optional($.finally_clause),
    ),

    catch_clause: $ => seq(
      'catch',
      field('type', $.identifier),
      optional(field('name', $.identifier)),
      field('body', $.block),
    ),

    catch_all: $ => seq(
      'catch',
      field('body', $.block),
    ),

    finally_clause: $ => seq(
      'finally',
      field('body', $.block),
    ),

    // ── Assert ───────────────────────────────────────────────────

    assert_statement: $ => seq(
      'assert',
      field('condition', $._expression),
      optional(seq(',', field('message', $._expression))),
    ),

    // ── Import ───────────────────────────────────────────────────
    // import "file.helen" [as alias]
    // import std.module.* | import std.module.{fn1, fn2} | import std.module as Alias
    // NOTE: 'std' is NOT a keyword — it's just an identifier convention

    import_statement: $ => seq(
      'import',
      choice(
        // File import: import "path/to/module.helen" [as alias]
        seq(
          $.string,
          optional(seq('as', field('alias', $.identifier))),
        ),
        // Stdlib import: import std.module.xxx
        seq(
          field('root', $.identifier),  // usually "std"
          '.',
          field('module', $.identifier),
          choice(
            seq('.', '*'),                              // wildcard
            seq('.', '{', commaSep($.identifier), '}'), // selective
            seq('as', field('alias', $.identifier)),    // namespace
          ),
        ),
      ),
    ),

    // ── Alias ────────────────────────────────────────────────────

    alias_statement: $ => seq(
      'alias',
      field('canonical', $.identifier),
      'as',
      field('alias', $.identifier),
    ),

    // ── Expressions ──────────────────────────────────────────────

    _expression: $ => choice(
      $._literal,
      $.identifier,
      $.binary_expression,
      $.unary_expression,
      $.call_expression,
      $.index_expression,
      $.access_expression,
      $.grouping_expression,
      $.lambda_expression,
      $.pipe_expression,
      $.list_expression,
      $.map_expression,
      $.match_expression,
      $.llm_act_expression,
      $.llm_if_statement,
      $.spawn_expression,
      $.if_expression,
      $.type_cast_expression,
    ),

    binary_expression: $ => choice(
      prec.left(1, seq(field('left', $._expression), field('op', choice('+', '-', '*', '/', '%')), field('right', $._expression))),
      prec.left(2, seq(field('left', $._expression), field('op', choice('==', '!=', '<', '>', '<=', '>=')), field('right', $._expression))),
      prec.left(3, seq(field('left', $._expression), field('op', choice('&&', '||')), field('right', $._expression))),
    ),

    unary_expression: $ => prec(5, seq(
      field('op', choice('-', '!')),
      field('operand', $._expression),
    )),

    call_expression: $ => prec(4, seq(
      field('function', $._expression),
      field('arguments', $.argument_list),
    )),

    index_expression: $ => prec.left(4, seq(
      field('object', $._expression),
      '[',
      field('index', $._expression),
      ']',
    )),

    access_expression: $ => prec.left(4, seq(
      field('object', $._expression),
      '.',
      field('field', $.identifier),
    )),

    grouping_expression: $ => seq('(', $._expression, ')'),

    // fn(params) { body } — lambda
    lambda_expression: $ => seq(
      'fn',
      optional($.parameter_list),
      $.block,
    ),

    // value |> fn
    pipe_expression: $ => prec.left(0, seq(
      field('value', $._expression),
      '|>',
      field('function', $._expression),
    )),

    // [items]
    list_expression: $ => seq('[', commaSep($._expression), ']'),

    // {"key": value} or {} for empty map
    map_expression: $ => seq('{', commaSep($.map_entry), '}'),

    map_entry: $ => seq(
      field('key', $._expression),
      ':',
      field('value', $._expression),
    ),

    // ── LLM Primitives ───────────────────────────────────────────

    // llm act <prompt> [media(...)]* [on_chunk <cb>] ...
    llm_act_expression: $ => prec.right(10, seq(
      'llm',
      'act',
      optional(field('prompt', $._expression)),
      repeat($.media_expression),
      repeat($.on_chunk_clause),
      optional($.on_complete_clause),
      optional($.on_tool_end_clause),
      optional($.on_media_clause),
      repeat($.on_generate_clause),
      optional($.provider_clause),
    )),

    media_expression: $ => seq('media', $.argument_list),

    on_chunk_clause: $ => prec.right(10, seq('on_chunk', $._expression)),
    on_complete_clause: $ => prec.right(10, seq('on_complete', $._expression)),
    on_tool_end_clause: $ => prec.right(10, seq('on_tool_end', $._expression)),
    on_media_clause: $ => prec.right(10, seq('on_media', $._expression)),
    on_generate_clause: $ => prec.right(10, seq('on_generate', $._expression)),
    provider_clause: $ => prec.right(10, seq('provider', '(', $._expression, ')')),

    // llm if condition { "label" { body } ... }
    llm_if_statement: $ => prec.right(seq(
      'llm', 'if',
      field('condition', $._expression),
      field('branches', $.llm_branches),
    )),

    llm_branches: $ => seq('{', repeat1($.llm_branch), '}'),

    llm_branch: $ => seq(
      field('label', $._expression),
      field('body', $.block),
    ),

    // spawn Agent(args) [resume("session_id")]
    spawn_expression: $ => seq(
      'spawn',
      field('agent', $.identifier),
      $.argument_list,
      optional($.resume_clause),
    ),

    resume_clause: $ => seq(
      'resume',
      '(',
      $._expression,
      ')',
    ),

    // if as expression
    if_expression: $ => prec.right(seq(
      'if',
      field('condition', $._expression),
      field('consequence', $.block),
      optional(seq(
        'else',
        field('alternative', choice($.block, $.if_expression)),
      )),
    )),

    // Type cast: expr as Type
    type_cast_expression: $ => prec.left(3, seq(
      $._expression,
      'as',
      $._type,
    )),
  },
});

function commaSep(rule) {
  return optional(commaSep1(rule));
}

function commaSep1(rule) {
  return seq(rule, repeat(seq(',', rule)), optional(','));
}
