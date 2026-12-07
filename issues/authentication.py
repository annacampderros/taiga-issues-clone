from rest_framework import authentication
from rest_framework import exceptions
from issues.models import UserProfile

class ApiKeyAuthentication(authentication.BaseAuthentication):
    def authenticate(self, request):
        api_key = request.headers.get('X-API-KEY')

        if not api_key:
            return None


        try:
            profile = UserProfile.objects.select_related('user').get(api_key=api_key)
        except UserProfile.DoesNotExist:
            raise exceptions.AuthenticationFailed('Invalid API key')

        return (profile.user, None)