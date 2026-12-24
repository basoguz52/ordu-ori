"""Local smoke test for a disposable school_test database with an admin fixture."""
from concurrent.futures import ThreadPoolExecutor
from http.cookiejar import CookieJar
import json
import os
from threading import Barrier
from urllib.error import HTTPError
from urllib.request import build_opener, HTTPCookieProcessor, ProxyHandler, Request
from uuid import uuid4

BASE = 'http://127.0.0.1:17624/api/'
RUN = uuid4().hex[:12]
PASSWORD = uuid4().hex


class Client:
    def __init__(self):
        self.jar = CookieJar()
        self.http = build_opener(ProxyHandler({}), HTTPCookieProcessor(self.jar))
        assert len(self.call('directory')['districts']) == 19

    def call(self, path, data=None, expect=200, method=None, csrf=True, main=False):
        headers = {'Content-Type': 'application/json'}
        if csrf and data is not None:
            headers['X-CSRF-Token'] = next(c.value for c in self.jar if c.name == 'SCHOOL-XSRF-TOKEN')
        url = BASE + ('' if main else 'school/') + path
        body = None if data is None else json.dumps(data).encode()
        try:
            response = self.http.open(Request(url, body, headers, method=method), timeout=10)
        except HTTPError as error:
            response = error
        raw = response.read()
        assert response.code == expect, (path, response.code, raw[:250])
        return json.loads(raw) if raw else None


def run():
    admin_login = dict(email=os.environ['TEST_ADMIN_EMAIL'], password=os.environ['TEST_ADMIN_PASSWORD'])
    admins = [Client(), Client()]
    for admin in admins:
        assert admin.call('login', admin_login)['user']['is_admin']
    admin = admins[0]
    school = admin.call('admin/schools', dict(name='Test ' + RUN, district_id=2), 201)['id']
    # Ana site öz-kaydı hâlâ onay gerektirir.
    existing = Client()
    account = dict(email=f'{RUN}-existing@example.test', password=PASSWORD)
    existing.call('register', dict(**account, full_name='Test Kullanıcı'), 201, main=True)
    existing.call('login', account, 403)
    assert existing.call('me', expect=401)['error']['code'] == 'unauthorized'
    teachers = [Client(), Client()]
    ids = []
    for n, teacher in enumerate(teachers):
        login = dict(email=f'{RUN}-{n}@example.test', password=PASSWORD)
        form = dict(**login, password_confirm=PASSWORD, phone_number='05551234567',
                    full_name='Test Öğretmen', school_id=school, is_admin=True)
        teacher.call('register', form, 403, csrf=False)
        teacher.call('register', dict(form, school_id=999999999), 422)
        ids.append(teacher.call('register', form, 201)['application_id'])
        teacher.call('register', form, 409)
        assert not teacher.call('login', login)['user']['is_admin']
        assert teacher.call('me')['membership']['status'] == 'pending'
        teacher.call('admin/teachers', expect=403)
        teacher.call('athletes', expect=403)
        teacher.call('applications', dict(school_id=school), 409)
        teacher.call('login', login, 403, main=True)
        assert teacher.call('me', main=True)['user'] is None
        teacher.call('directory')

    barrier = Barrier(2)

    def approve(i):
        barrier.wait(timeout=5)
        try:
            admins[i].call(f'admin/teachers/{ids[i]}', dict(status='approved'), method='PUT')
            return True
        except AssertionError as exc:
            assert exc.args[0][1] == 409 and b'conflict' in exc.args[0][2], exc
            return False

    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(approve, (0, 1)))
    assert results.count(True) == 1
    winner = results.index(True)
    other = 1 - winner
    assert teachers[winner].call('athletes?school_id=9999')['items'] == []
    assert any(t['id'] == ids[winner] and t['status'] == 'approved'
               for t in admin.call('admin/teachers')['items'])
    teachers[other].call('athletes', expect=403)
    admin.call(f'admin/teachers/{ids[winner]}', dict(status='suspended'), method='PUT')
    teachers[winner].call('athletes', expect=403)
    admin.call(f'admin/teachers/{ids[other]}', dict(status='approved'), method='PUT')
    assert teachers[other].call('athletes')['items'] == []
    assert teachers[other].call('me')['membership']['school_id'] == school
    teachers[other].call('logout', {}, 204)
    teachers[other].call('me', expect=401)
    print('OK: district directory, CSRF, rollback, role separation, concurrent approval, transfer')


if __name__ == '__main__':
    run()
