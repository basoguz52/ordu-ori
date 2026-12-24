"""Run only against the disposable backend described in docs/OKUL-SPORLARI-API.md."""
import os
from urllib.request import Request
from urllib.error import HTTPError
import csv
from school_api import BASE
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from school_api import Client, RUN, PASSWORD


def teacher():
    school = admin.call('admin/schools', dict(name='Okul '+os.urandom(6).hex(), district_id=2), 201)['id']
    user = Client()
    login = dict(email=os.urandom(8).hex()+'@example.test', password=PASSWORD)
    application = user.call('register', dict(**login, full_name='Öğretmen', phone_number='05551112233',
        password_confirm=PASSWORD, school_id=school), 201)
    user.call('login', login)
    user.call('panel', expect=403)
    admin.call('admin/teachers/'+str(application['application_id']), dict(status='approved'), method='PUT')
    return school, user, login


admin = Client()
admin.call('login', dict(email=os.environ['TEST_ADMIN_EMAIL'], password=os.environ['TEST_ADMIN_PASSWORD']))
school, user, login = teacher()
second_school, second, _ = teacher()
config = 'admin/config/'
user.call(config+'seasons', dict(name=RUN), 403)
season = admin.call(config+'seasons', dict(name=RUN))['id']
category = dict(name='Yıldız', code='YK', gender='F', born_from='2011-01-01',
                born_until='2014-12-31', active=True, season_id=season)
cat = admin.call(config+'categories', category)['id']
copied = admin.call(config+'seasons', dict(name=RUN+'copy', copy_from=season))['id']
assert not next(c for c in admin.call('panel')['categories'] if c['season_id']==copied)['active']
race = dict(name='Test '+RUN, season_id=season, location='Ordu', starts_at='2099-01-01T10:00',
            registration_start_at='2020-01-01T10:00', registration_end_at='2098-01-01T10:00',
            registration_mode='auto', categories=[dict(category_id=cat, school_limit=1)], published=False)
race['id'] = admin.call(config+'events', race)['id']
path = 'events/'+str(race['id'])+'/entries'
person = dict(first_name='Deneme', last_name='Sporcu', category_id=cat, gender='F',
              license_no=RUN, birth_date='2011-01-01', si_chip_no='')
user.call('athletes', dict(person, birth_date='2010-12-31'), 422)
user.call('athletes', dict(person, gender='M'), 422)
a = user.call('athletes', person)['id']
user.call('athletes', person, 409)
b = user.call('athletes', dict(person, license_no=RUN+'b'))['id']
user.call(path, dict(athlete_ids=[a]), 403)
race['published'] = True
admin.call(config+'events', race)
assert not second.call('panel?school_id='+str(school))['athletes']
second.call('athletes/'+str(a), person, 404, 'PUT')
assert second.call(path, dict(athlete_ids=[a]))['results'][0]['error']
other_session = Client()
other_session.call('login', login)
barrier = Barrier(2)


def enter(pair):
    client, athlete = pair
    barrier.wait(timeout=5)
    return client.call(path, dict(athlete_ids=[athlete]))['results'][0]


with ThreadPoolExecutor(2) as pool:
    responses = list(pool.map(enter, [(user, a), (other_session, b)]))
assert sum('registration_id' in r for r in responses) == 1, responses
assert any('kontenjan' in r.get('error','') for r in responses)
race['categories'][0]['school_limit'] = None
admin.call(config+'events', race)
results = user.call(path, dict(athlete_ids=[a,b]))['results']
assert sum('registration_id' in r for r in results) == 1
race['categories'][0]['school_limit'] = 1
admin.call(config+'events', race, 409)
race['categories'][0]['school_limit'] = None
c = user.call('athletes', dict(person, license_no=RUN+'c', si_chip_no=123))['id']
d = second.call('athletes', dict(person, license_no=RUN+'d', si_chip_no=123))['id']
assert user.call(path, dict(athlete_ids=[c]))['results'][0]['registration_id']
assert 'SI' in second.call(path, dict(athlete_ids=[d]))['results'][0]['error']
entries = user.call('panel')['entries']
assert len(entries) == 3
rid = next(e['id'] for e in entries if e['athlete_id']==a)

visitor = Client()
public = f"events/{race['id']}/participants"
reports = f"admin/events/{race['id']}/"
visitor.call(public, expect=404)
visitor.call(reports+'report', expect=401)
user.call(reports+'report', expect=403)
user.call(reports+'oe2010', expect=403)
user.call(reports+'si', {}, 403, 'PUT')
race['participants_public'] = True
admin.call(config+'events', race)
visible = visitor.call(public)['entries']
assert len(visible) == 3 and all(set(row) == {'first_name','last_name','category','school'} for row in visible)
admin.call(config+'events', dict(race, published=False))
visitor.call(public, expect=404)
admin.call(config+'events', race)
assert len(admin.call(reports+'report')['contacts']) == 1
bid = next(e['id'] for e in entries if e['athlete_id']==b)


def assign(*changes, status=200):
    return admin.call(reports+'si', dict(changes=[
        dict(id=i, previous=old, si_chip_no=new) for i,old,new in changes]), status, 'PUT')


assign((rid,None,123), status=409)
assign((rid,None,456),(bid,None,456), status=409)
assign((rid,None,456),(99999999,None,789), status=409)
assign((rid,None,-1), status=422)
assign((rid,None,456),(bid,None,789))
assign((rid,None,777), status=409)
updated = assign((rid,456,789),(bid,789,456))['entries']
assert next(e['si_chip_no'] for e in updated if e['id']==rid)==789
assert next(e['si_chip_no'] for e in user.call('panel')['athletes'] if e['id']==a) is None
data = admin.http.open(BASE+'school/'+reports+'oe2010').read().decode('cp1254')
header, *lines = csv.reader(data.splitlines(), delimiter=';')
assert header[0]=='OE0001' and len(header)==58 and len(lines)==3
assert all(len(line)==58 and line[7]=='2011' and line[20]=='Altınordu' and line[26]=='Yıldız'
           and not line[35] for line in lines)
assert {line[3]:line[48] for line in lines} == {'123':'','456':'X','789':'X'}
# Reuse the OE0001 export as an OE0012 results fixture.

pub = f"events/{race['id']}/publications/"
user.call('admin/news', {}, 403)
user.call('admin/'+pub+'live', {}, 403)
visitor.call(pub+'official', expect=404)
visitor.call(pub+'splits', expect=422)
notice = admin.call('admin/news', dict(title=RUN, body='Test', published=False))['id']
assert all(n['id'] != notice for n in visitor.call('home')['news'])
admin.call('admin/news', dict(id=notice, title=RUN, body='Not', published=True))
assert any(n['id'] == notice for n in visitor.call('home')['news'])
admin.call('admin/news', dict(id=notice, remove=True))


def upload(kind, content, filename, status=200):
    token = next(c.value for c in admin.jar if c.name == 'SCHOOL-XSRF-TOKEN')
    body = (f'--school\r\nContent-Disposition: form-data; name="file"; filename="{filename}"\r\n'
            'Content-Type: application/octet-stream\r\n\r\n').encode() + content + b'\r\n--school--\r\n'
    req = Request(BASE+'school/admin/'+pub+kind, body, {
        'Content-Type':'multipart/form-data; boundary=school', 'X-CSRF-Token':token})
    try:
        response = admin.http.open(req)
    except HTTPError as e:
        response = e
    assert response.code == status, response.read()[:300]


header[0] = 'OE0012'
for line, seconds, code in zip(lines, ['22:13','21:10',''], ['0','0','3']):
    line[13], line[14] = seconds, code
raw = '\r\n'.join(';'.join(x) for x in [header]+lines).encode('cp1254')
upload('official', raw, 'results.csv')
result = visitor.call(pub+'official')
assert [r['position'] for r in result['entries']] == [1,2,None]
assert [r['gap'] for r in result['entries']] == [0,63,None]
assert result['entries'][2]['status']=='MP'
assert set(result['entries'][0]) == {'first_name','last_name','school','category','status','seconds','gap','position'}
upload('official', raw[:-35], 'results.csv', 422)
assert visitor.call(pub+'official') == result
html = ('<html><a id="y"></a><table><tr><td id="c00">Yıldız (1/3)</td></tr></table>'
        '<table></table><table><tr><td>1</td><td>789</td><td>Deneme Sporcu</td>'
        '<td>Test</td><td>19:23</td></tr></table></html>').encode('cp1254')
upload('live', html, 'live.html')
live = visitor.call(pub+'live')
assert live['entries'][0]['seconds']==1163
upload('live', html[:-10], 'live.html', 422)
assert visitor.call(pub+'live') == live
assert visitor.call(pub+'official') == result
admin.call(config+'events', dict(race, published=False))
visitor.call(pub+'live', expect=404)
admin.call(config+'events', race)
for kind in ['live','official']:
    admin.call('admin/'+pub+kind, dict(remove=True))
    visitor.call(pub+kind, expect=404)

assign((rid,789,None))
second.call(path, dict(registration_id=rid), 409, 'DELETE')
race['registration_mode'] = 'closed'
admin.call(config+'events', race)
user.call(path, dict(registration_id=rid), 403, 'DELETE')
user.call('athletes/'+str(a), dict(person, first_name='Yeni'), method='PUT')
user.call('athletes/'+str(a), {}, method='DELETE')
panel = user.call('panel')
assert len(panel['athletes']) == 2 and all(e['first_name']=='Deneme' for e in panel['entries'])
admin.call(path, dict(registration_id=rid, school_id=school), method='DELETE')
assert len(user.call('panel')['entries']) == 2
print('OK: permissions, date/sex, concurrent limit, duplicates, SI, snapshot, removal, admin override')
