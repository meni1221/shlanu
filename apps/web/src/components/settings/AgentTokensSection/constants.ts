export const AGENT_TOKENS_TEXT = {
  title: 'גישת סוכני AI',
  description:
    'טוקן אישי מאפשר לסוכן AI (כמו Claude או ChatGPT) לעבוד עם המשימות, היומן והקניות של המשפחה דרך MCP — רק עם ההרשאות שתבחרו, ואפשר לבטל בכל רגע.',
  namePlaceholder: 'שם הטוקן, למשל: Claude',
  create: 'יצירת טוקן',
  revoke: 'ביטול',
  revoked: 'בוטל',
  copyHint: 'הטוקן מוצג פעם אחת בלבד — העתיקו אותו עכשיו ושמרו במקום בטוח:',
  mcpHint: 'כתובת ה-MCP: https://shlanu.com/mcp',
  scopes: [
    { value: 'tasks:read', label: 'קריאת משימות' },
    { value: 'tasks:write', label: 'יצירת משימות' },
    { value: 'calendar:read', label: 'קריאת יומן' },
    { value: 'shopping:read', label: 'קריאת קניות' },
    { value: 'shopping:write', label: 'הוספת קניות' },
    { value: 'budget:read', label: 'קריאת תקציב' },
  ],
};
