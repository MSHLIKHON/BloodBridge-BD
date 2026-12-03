"""Read-only HTTP workflow checks for the local demo installation.

Run: python3 tests/live_smoke.py --demo
Uses existing demo accounts; does not create requests or change account status.
Sign-ins update normal session/login metadata. Requires PHP and MySQL running.
"""
import argparse
import http.cookiejar
import json
import os
import urllib.error
import urllib.parse
import urllib.request


class Client:
    def __init__(self, base):
        self.base = base.rstrip('/') + '/api/v1/index.php?'
        self.token = ''
        self.opener = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def call(self, action, body=None, **query):
        headers = {'Content-Type': 'application/json', 'X-CSRF-Token': self.token}
        req = urllib.request.Request(
            self.base + urllib.parse.urlencode(dict(action=action, **query)),
            data=None if body is None else json.dumps(body).encode(), headers=headers)
        try:
            response = self.opener.open(req, timeout=10)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            data = json.load(response)
            self.token = data.get('csrf_token', self.token)
            return response.code, data

    def login(self, email, password):
        expect(self.call('session')[0] == 200, 'Session token available')
        status, _ = self.call('login', {'email': email, 'password': password, 'portal': 'personal'})
        expect(status == 200, 'Demo account sign-in')


def expect(condition, label):
    if not condition:
        raise RuntimeError(label + ' failed')
    print('PASS: ' + label)


def run(base):
    admin, donor = Client(base), Client(base)
    # Fail before any login attempts if the database is unavailable.
    expect(admin.call('public_directory')[0] == 200, 'Database-backed public directory')
    try:
        admin.login('admin@bloodbridge.test', os.getenv('BB_QA_ADMIN_PASSWORD', 'admin123'))
        for action in ['admin_overview', 'admin_accounts', 'hospital_applications']:
            status, data = admin.call(action)
            expect(status == 200, action)
            if action == 'admin_accounts':
                forbidden = {'password', 'password_hash', 'medical_conditions', 'phone'}
                expect(all(not forbidden.intersection(row) for row in data['data']), 'Safe account fields')
        for kind in ['Requests', 'Donations', 'Stock', 'Clubs', 'Audit']:
            status, data = admin.call('reports', kind=kind)
            expect(status == 200 and isinstance(data.get('data'), list), kind + ' report')
        expect(admin.call('reports', kind='Unknown')[0] == 422, 'Invalid report filter rejected')
        expect(admin.call('map_location')[0] == 403, 'Admin denied personal location settings')
        donor.login('donor@bloodbridge.test', os.getenv('BB_QA_DONOR_PASSWORD', 'donor123'))
        status, location = donor.call('map_location')
        expect(status == 200 and set(location['data']) == {'consent', 'latitude', 'longitude', 'updated_at'}, 'Own location settings expose only expected fields')
        for action in ['admin_overview', 'admin_accounts', 'hospital_applications', 'reports']:
            expect(donor.call(action)[0] == 403, 'Donor denied ' + action)
        status, data = donor.call('nearby_donors', blood_group='A+')
        expect(status == 200 and isinstance(data.get('data'), list), 'Matching donor map response')
        allowed = {'label', 'blood_group', 'latitude', 'longitude', 'area'}
        expect(all(set(row) <= allowed and row['blood_group'] == 'A+' for row in data['data']), 'Map field privacy and blood filter')
        expect(donor.call('nearby_donors', blood_group='invalid')[0] == 422, 'Invalid map blood group rejected')
    finally:
        for client in [admin, donor]:
            if client.token:
                client.call('logout', {})
    expect(admin.call('admin_overview')[0] == 401, 'Logged-out access denied')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--demo', action='store_true', required=True,
                        help='Use the existing local demo accounts')
    args = parser.parse_args()
    try:
        run('http://127.0.0.1:8511')
    except (RuntimeError, OSError, ValueError) as error:
        print('STOP: ' + str(error))
        raise SystemExit(1)
