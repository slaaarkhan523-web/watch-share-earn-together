import { expect, it } from 'vitest';
import { safePeopleSearch } from '@/lib/search-rules';
it('searches names and usernames without allowing filter syntax or wildcard injection', () => { expect(safePeopleSearch('Ali')).toBe('Ali'); expect(safePeopleSearch('@ali_hassan')).toBe('ali_hassan'); expect(safePeopleSearch('علی حسن')).toBe('علی حسن'); expect(safePeopleSearch('%_ali,username.eq.secret')).toBe('_aliusernameeqsecret'); });
